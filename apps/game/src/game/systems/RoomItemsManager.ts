import Phaser from "phaser";
import { WorldObject } from "../types/WorldObject";
import { GHOST_ALPHA, ghostedItemIds, readInteriorView } from "./interiorView";
import type { LightSource } from "./AmbientLightOverlay";
import { rotateConeDirection, rotateLightOrigin } from "./lightRotation";
import {
  getDirectionalFootprint,
  getDirectionalSurface,
  toWorldTiles,
} from "./IsoFootprint";
import { applySpriteOffset } from "../utils/tileAnchor";
import { getSpriteFrameIndex, getSpriteFrameHeight, getSpriteFrameWidth } from "../utils/spriteFrames";
import { pointerToScreenPosition } from "../utils/pointerToScreenPosition";
import IsoGrid from "../iso/IsoGrid";
import { depthFromGroundPoint } from "../iso/IsoDepth";
import { FLOOR_SURFACE_DEPTH, WALL_SURFACE_DEPTH } from "../utils/depth";
import { loadTextureOnce } from "../utils/phaserAssetCache";
import { isSpawnItem } from "../utils/spawnPoint";
import WorldObjectAnimator from "./WorldObjectAnimator";
import { emitRoomItemInteraction } from "../network/roomItemInteractions";
import {
  WALK_HEAD_CLEARANCE,
  isOpenStateKey,
  itemLevelHeight,
  type RemoteStateUpdate,
} from "@codebuddies/world-objects";

/** Una pieza dentro de una casilla, con su tramo de altura. */
export type TileLevelEntry = {
  id: string;
  elevation: number;
  height: number;
  collides: boolean;
  singleTile: boolean;
  /** ¿Tiene superficie para apilar encima (bloque, mesa)? */
  surface: boolean;
  /** ¿Es el punto de aparición? (no comparte casilla) */
  spawn: boolean;
};

type Occupancy = {
  blocking: Set<string>;
  occupied: Set<string>;
  /** "x,y" -> piezas en esa casilla (para apilar, flotar y compartir). */
  levels: Map<string, TileLevelEntry[]>;
  /** "x,y,h" de los bloques en el aire a los que se puede pegar otro al costado. */
  sideBlocks: Set<string>;
};

/**
 * Payload de un room item tal como lo entrega el servidor (evento
 * `room:item:placed` / `room:items` / `room:surface:painted`).
 *
 * Antes cada call site desarmaba este objeto en una llamada posicional de 14
 * argumentos, repetida casi idéntica en tres sitios (LobbyScene.spawnRoomItem
 * y FurnitureSocketSystem ×2), y cada uno calculaba por su cuenta la posición
 * en pantalla. Ahora el cálculo vive sólo aquí.
 */
export type RoomItemPayload = {
  id: string;
  x: number;
  y: number;
  rotation?: number | null;
  roomId?: string | null;
  userId?: string | null;
  item: any;
  state?: any;
  elevation?: number | null;
  parentRoomItemId?: string | null;
  wallSide?: string | null;
  wallOffset?: number | null;
  color?: number | null;
};

// Clicable solo donde el frame ACTUAL del PNG es opaco: el aire transparente
// deja pasar el click (a otro mueble detrás o a handleClickToMove). Phaser lee
// gameObject.frame en cada test, así que rotar (setFrame) no requiere rehacerlo.
export const ITEM_INTERACTIVE_CONFIG = {
  pixelPerfect: true,
  alphaTolerance: 1,
  useHandCursor: true,
} as const;

/**
 * ¿Es el botón izquierdo?
 *
 * Phaser dispara `pointerdown` con cualquier botón, así que sin esto el click
 * derecho también interactuaría. El derecho cae al camino de siempre
 * (seleccionar + menú), que es como se sigue llegando al menú de un objeto
 * interactivo en modo juego.
 *
 * Un puntero táctil no tiene `leftButtonDown`; en ese caso se toma como
 * izquierdo, que es lo que un toque representa.
 */
function isLeftButton(pointer: { leftButtonDown?: () => boolean }): boolean {
  return typeof pointer?.leftButtonDown === "function"
    ? pointer.leftButtonDown()
    : true;
}

export default class RoomItemsManager {
  private scene: Phaser.Scene;
  private grid: IsoGrid;

  private items = new Map<string, WorldObject>();

  // El punto de aparición solo se ve en modo construcción.
  private spawnVisible = false;

  // Modo "Ver interior" (ver interiorView.ts): paredes de adelante en
  // fantasma. Solo visual, se recalcula en cada invalidateOccupancy().
  private interiorView = readInteriorView();
  private ghosted = new Set<string>();

  // Sprite del mueble actualmente seleccionado (clic simple, sin abrir
  // modal) — solo uno a la vez, se destiñe automáticamente al seleccionar
  // otro o al deseleccionar (Escape / clic en otro lado / cerrar el menú).
  private selectedId: string | null = null;

  /**
   * Ejecutor visual de los objetos con `behavior`. Sólo dibuja: qué estado
   * tiene un objeto lo decide el servidor. Los objetos de siempre
   * (`behavior = null`) no se registran siquiera y siguen exactamente igual.
   */
  private animator: WorldObjectAnimator;

  constructor(scene: Phaser.Scene, grid: IsoGrid) {
    this.scene = scene;
    this.grid = grid;
    this.animator = new WorldObjectAnimator(scene.textures as any, (url) =>
      loadTextureOnce(scene, url),
    );
    // Una puerta que termina de abrirse o cerrarse cambia la colisión. Solo
    // se recalcula si el objeto bloquea el paso; el resto no cuesta nada.
    this.animator.setStateListener((id) => {
      const worldData = this.items.get(id)?.item?.worldData;
      if (worldData?.isCollidable === true && !worldData?.walkable) {
        this.invalidateOccupancy();
      }
    });
  }

  /**
   * Un tick del bucle de la escena para las animaciones de world objects.
   * Sólo recorre los objetos con animación activa (ver WorldObjectAnimator).
   */
  update(now = Date.now()) {
    this.animator.update(now);
  }

  /** Refleja en pantalla lo que difundió el servidor en `room:item:state`. */
  applyRemoteBehaviorState(id: string, update: RemoteStateUpdate) {
    this.animator.applyRemoteState(id, update, Date.now());
  }

  private get elevationStep() {
    return this.grid.elevationStep;
  }

  /**
   * Tiles que ocupa un item en coordenadas de mundo, resolviendo su
   * footprint por dirección y su `origin`.
   */
  private occupiedTilesOf(
    tileX: number,
    tileY: number,
    worldData: any,
    rotation: number,
  ) {
    return toWorldTiles(
      tileX,
      tileY,
      getDirectionalFootprint(worldData, rotation),
    );
  }

  /**
   * Punto de apoyo del sprite: el ancla del footprint COMPLETO, no la del
   * tile `origin`. Ver IsoGrid.footprintAnchor para por qué esa distinción
   * importa en muebles de varios tiles.
   */
  private groundAnchorFor(
    tileX: number,
    tileY: number,
    worldData: any,
    rotation: number,
  ) {
    const tiles = this.occupiedTilesOf(tileX, tileY, worldData, rotation);
    return (
      this.grid.footprintAnchor(tiles) ?? {
        ...(this.grid.groundAnchor(tileX, tileY) ?? { x: 0, y: 0 }),
        frontTile: { x: tileX, y: tileY },
      }
    );
  }

  addItem(payload: RoomItemPayload, texture: string) {
    if (!this.scene.textures.exists(texture)) {
      console.error("TEXTURA NO CARGADA", texture);
      return null;
    }

    const id = payload.id;
    const tileX = payload.x;
    const tileY = payload.y;
    const rotation = payload.rotation ?? 0;
    const elevation = payload.elevation ?? 0;
    const parentRoomItemId = payload.parentRoomItemId ?? null;
    const wallSide = payload.wallSide ?? null;
    const wallOffset = payload.wallOffset ?? null;

    const itemData = { ...payload.item, roomItemState: payload.state };
    const worldData = itemData?.worldData;
    const state = payload.state ?? {};
    const isSurface =
      state?.surface || worldData?.kind === "FLOOR" || worldData?.kind === "WALL";

    const tex = this.scene.textures.get(texture);
    const frameWidth = getSpriteFrameWidth(worldData);
    const frameHeight = getSpriteFrameHeight(worldData);

    let frameName = "__BASE";

    // Spritesheet horizontal de 1/2/4 caras: el frame se envuelve al número
    // de caras (worldData.directions), no a la rotación cruda 0-3.
    if (!isSurface && frameWidth && frameHeight && rotation >= 0 && rotation <= 3) {
      const frameIndex = getSpriteFrameIndex(rotation, worldData);
      frameName = `${texture}-room-${frameIndex}`;

      if (!tex.has(frameName)) {
        tex.add(frameName, 0, frameWidth * frameIndex, 0, frameWidth, frameHeight);
      }
    }

    const surfaceSprites = isSurface
      ? this.createSurfaceSprites(texture, tileX, tileY, itemData, wallSide)
      : [];

    const anchor = this.groundAnchorFor(tileX, tileY, worldData, rotation);

    const sprite =
      surfaceSprites[0] ??
      this.scene.add.sprite(
        anchor.x,
        anchor.y - elevation * this.elevationStep,
        texture,
        frameName,
      );

    sprite.setOrigin(0.5, 1);

    // Calibración visual por-item (WorldItemData.spriteOffsetX/Y): corre solo
    // el sprite respecto de su ancla, no el footprint/profundidad/colisión.
    // Las superficies (FLOOR/WALL) se pegan a la tile y no se calibran.
    if (!isSurface) {
      applySpriteOffset(sprite, worldData, rotation);
    }

    const worldObject: WorldObject = {
      roomItemId: id,
      roomId: payload.roomId ?? "",
      ownerId: payload.userId ?? "",
      rotation,
      tileX,
      tileY,
      elevation,
      parentRoomItemId,
      wallSide,
      wallOffset,
      state,
      color: payload.color ?? null,
      sprite,
      surfaceSprites,
      item: itemData,
    };

    this.items.set(id, worldObject);
    this.invalidateOccupancy();
    if (isSpawnItem(itemData)) sprite.setVisible(this.spawnVisible);

    if (!isSurface) {
      this.applyColor(worldObject);
      this.updateSingleItemDepth(worldObject);
      sprite.setInteractive(ITEM_INTERACTIVE_CONFIG);
      // Estado inicial (ej: la TV ya estaba encendida al entrar a la sala).
      this.applyItemState(id);
      // Objetos con `behavior`: el animator resuelve el frame inicial, que
      // puede ser una transición a medias si alguien la disparó hace un
      // instante. Para los objetos de siempre devuelve false y no hace nada.
      this.animator.register(worldObject, Date.now());
    }

    if (!isSurface) {
      sprite.on(
        "pointerdown",
        (
          pointer: Phaser.Input.Pointer,
          _localX: number,
          _localY: number,
          event: Phaser.Types.Input.EventData,
        ) => {
          // Si hay un mueble en mano (modo construcción), dejamos que el
          // pointerdown suba hasta FurniturePlacementSystem para que lo
          // coloque encima de este item en vez de seleccionarlo.
          if ((this.scene as any).buildSystem?.getCurrentItem?.()) {
            return;
          }
          // Copiando o pegando un grupo: el clic es para la herramienta.
          if ((this.scene as any).groupClipboard?.isActive?.()) {
            return;
          }

          // Sin esto, el pointerdown global de la escena (this.input.on
          // "pointerdown" -> handleClickToMove) también se dispara y el
          // personaje sale a caminar hacia el mueble clickeado a la vez que
          // se selecciona.
          event.stopPropagation();

          // ── click izquierdo en MODO JUEGO sobre un objeto interactivo ──
          //
          // Se pide la interacción y NO se toca nada en pantalla: no hay
          // actualización optimista. El objeto sólo se mueve cuando vuelve
          // `room:item:state`, que es lo que hace que todos los jugadores de
          // la sala vean exactamente la misma transición.
          //
          // El resto de los casos caen al comportamiento de siempre:
          //   · modo construcción  → seleccionar (mover / rotar / recoger)
          //   · botón derecho      → seleccionar, así el menú sigue siendo
          //                          alcanzable en un objeto interactivo
          //   · objeto sin CLICK   → seleccionar, igual que antes
          // Un PC de oficina (tag office:pc) propio abre CodeStudio: así se
          // trabaja en la empresa desde su oficina, sentado en la compu.
          if (this.isOwnOfficePc(worldObject) && isLeftButton(pointer)) {
            (window as any).openPC?.();
            return;
          }

          if (this.canInteractByClick(id, worldObject) && isLeftButton(pointer)) {
            emitRoomItemInteraction(id, "CLICK");
            return;
          }

          this.selectItem(id);

          window.dispatchEvent(
            new CustomEvent("room:item:selected", {
              detail: {
                furniture: worldObject,
                ...pointerToScreenPosition(this.scene, pointer),
              },
            }),
          );
        },
      );
    }

    return sprite;
  }

  /**
   * Recoloca el sprite de un item ya existente tras moverse o rotar.
   * Antes esto estaba duplicado y escrito a mano en
   * FurnitureSocketSystem.handleItemMoved y handleItemRotated, cada uno con
   * su propia copia de la fórmula de anclaje.
   */
  repositionItem(id: string) {
    const worldObject = this.items.get(id);
    if (!worldObject) return;

    const worldData = worldObject.item?.worldData;
    const isSurface =
      worldObject.state?.surface ||
      worldData?.kind === "FLOOR" ||
      worldData?.kind === "WALL";

    if (isSurface) return;

    const anchor = this.groundAnchorFor(
      worldObject.tileX,
      worldObject.tileY,
      worldData,
      worldObject.rotation,
    );

    worldObject.sprite.setPosition(
      anchor.x,
      anchor.y - worldObject.elevation * this.elevationStep,
    );

    // El offset de artwork es por dirección, así que rotar puede cambiarlo.
    applySpriteOffset(worldObject.sprite, worldData, worldObject.rotation);

    this.updateSingleItemDepth(worldObject);
  }

  /** ¿Es un PC de oficina (tag office:pc) del jugador actual? */
  private isOwnOfficePc(worldObject: WorldObject): boolean {
    if ((this.scene as any).isBuildModeActive?.()) return false;
    const tags: unknown = worldObject.item?.tags;
    if (!Array.isArray(tags) || !tags.includes("office:pc")) return false;
    const user = (this.scene.game as any).user;
    const myId = user?.userId ?? user?.id;
    return !!myId && worldObject.ownerId === myId;
  }

  /**
   * ¿Un click izquierdo sobre este objeto debe INTERACTUAR en vez de abrir el
   * menú de edición?
   *
   * Se piden las tres condiciones que el servidor exige, en el mismo orden, para
   * no mandar peticiones que sabemos que va a rechazar con un error visible:
   * el objeto es interactivo, admite CLICK, y su behavior declara alguna
   * transición de click.
   *
   * Y nunca en modo construcción: ahí el click izquierdo sigue siendo
   * "seleccionar para mover / rotar / recoger", que es el trabajo del editor.
   */
  private canInteractByClick(id: string, worldObject: WorldObject): boolean {
    if ((this.scene as any).isBuildModeActive?.()) return false;

    const worldData = worldObject.item?.worldData;
    if (!worldData?.isInteractable) return false;
    if (!worldData.interactionTypes?.includes("CLICK")) return false;

    return this.animator.respondsToTrigger(id, "CLICK");
  }

  // Tinte del objeto (room:item:colored). Mientras está seleccionado manda
  // el resaltado azul; al deseleccionar se vuelve a aplicar este color.
  setItemColor(id: string, color: number | null) {
    const worldObject = this.items.get(id);
    if (!worldObject) return;
    worldObject.color = color;
    if (this.selectedId !== id) this.applyColor(worldObject);
  }

  private applyColor(worldObject: WorldObject) {
    if (worldObject.color == null) worldObject.sprite.clearTint();
    else worldObject.sprite.setTint(worldObject.color);
  }

  // Solo resalta el sprite (tint); no abre ningún modal por sí solo — quién
  // reacciona a "room:item:selected" decide qué UI mostrar.
  selectItem(id: string) {
    if (this.selectedId === id) return;

    this.clearSelection();

    const worldObject = this.items.get(id);
    if (!worldObject) return;

    worldObject.sprite.setTint(0x8ecbff);
    this.selectedId = id;
  }

  // Devuelve true si realmente había algo seleccionado (para que quien
  // llama solo notifique a React si hubo un cambio real).
  clearSelection(): boolean {
    if (!this.selectedId) return false;

    const worldObject = this.items.get(this.selectedId);
    // Vuelve al color elegido por el dueño, no al sprite sin tinte.
    if (worldObject) this.applyColor(worldObject);
    this.selectedId = null;

    return true;
  }

  private createSurfaceSprites(
    texture: string,
    tileX: number,
    tileY: number,
    itemData: any,
    wallSide: string | null,
  ) {
    const sprites: Phaser.GameObjects.Sprite[] = [];

    const state = itemData?.roomItemState ?? itemData?.state ?? {};
    const width = Math.max(1, Number(state.width ?? itemData?.worldData?.width ?? 1));
    const height = Math.max(1, Number(state.height ?? itemData?.worldData?.height ?? 1));
    const kind = itemData?.worldData?.kind;

    for (let iy = 0; iy < height; iy++) {
      for (let ix = 0; ix < width; ix++) {
        const anchor = this.grid.groundAnchor(tileX + ix, tileY + iy);
        if (!anchor) continue;

        const sprite = this.scene.add.sprite(anchor.x, anchor.y, texture);

        sprite.setOrigin(0.5, 1);

        if (kind === "FLOOR") {
          sprite.setDisplaySize(this.grid.tileWidth, this.grid.tileHeight);
        }

        sprite.setAlpha(0.96);

        if (kind === "WALL" || wallSide) {
          sprite.setY(sprite.y - this.grid.tileHeight / 2);
          sprite.setDepth(WALL_SURFACE_DEPTH);
        } else {
          sprite.setDepth(FLOOR_SURFACE_DEPTH);
        }

        sprites.push(sprite);
      }
    }

    return sprites;
  }

  /**
   * Luz de un objeto, o null si ahora no ilumina.
   *
   * - Con interacción "encender" (TOGGLE): ilumina solo encendido.
   * - Sin ella, si el admin marcó "Emite luz": ilumina siempre (vela, farol).
   * Radio y color salen de WorldItemData (lightRadius / lightColor); sin
   * ellos, la luz cálida de siempre con un radio según el tamaño del sprite.
   */
  private lightOf(
    worldObject: WorldObject,
  ): { radius: number; color: number; x: number; y: number; cone?: { direction: number; spread: number } } | null {
    const worldData = worldObject.item?.worldData;
    const toggles =
      !!worldData?.isInteractable && (worldData?.interactionTypes ?? []).includes("TOGGLE");
    const lit = toggles ? !!worldObject.state?.on : !!worldData?.emitsLight;
    if (!lit) return null;

    const sprite = worldObject.sprite;
    const radius = Number(worldData?.lightRadius) || Math.max(64, sprite.displayWidth * 1.1);
    const hex = typeof worldData?.lightColor === "string" ? worldData.lightColor : "";
    const color = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0xffb35c;

    // Origen y forma (admin → "Forma de la luz"). Sin config: círculo en el
    // centro del sprite, como siempre. El origen es relativo al centro-abajo
    // del sprite (su ancla), así sigue al objeto si se mueve.
    const config = worldData?.lightConfig as
      | { shape?: string; originX?: number; originY?: number; direction?: number; spread?: number }
      | null
      | undefined;
    // La config es para la cara frontal (rotación 0): al girar el objeto,
    // el origen y el cono giran con él sobre el piso (ver lightRotation.ts).
    const steps = worldObject.rotation ?? 0;
    const origin = config
      ? rotateLightOrigin(Number(config.originX) || 0, Number(config.originY) || 0, steps)
      : null;
    const x = origin ? sprite.x + origin.x : sprite.x;
    // Sin config, el charco de luz se apoya en el PISO (cerca de la base del
    // objeto), no en la mitad del sprite: lo que se ilumina es el suelo.
    const y = origin ? sprite.y + origin.y : sprite.y - sprite.displayHeight * 0.18;
    const cone =
      config?.shape === "CONE"
        ? {
            direction: rotateConeDirection(Number(config.direction) || 0, steps),
            spread: Number(config.spread) || 70,
          }
        : undefined;
    return { radius, color, x, y, cone };
  }

  /**
   * Fuentes de luz para la oscuridad de la sala (AmbientLightOverlay), en
   * coordenadas del mundo. Se leen del sprite en vivo, así siguen al objeto
   * si se mueve o se re-apila.
   */
  getLightSources(): LightSource[] {
    const lights: LightSource[] = [];
    this.items.forEach((worldObject) => {
      const light = this.lightOf(worldObject);
      if (!light) return;
      lights.push({ x: light.x, y: light.y, radius: light.radius, color: light.color, cone: light.cone });
    });
    return lights;
  }

  // Refleja worldObject.state visualmente. La luz ya no se dibuja acá: la
  // dibuja AmbientLightOverlay a partir de getLightSources() (agujero en la
  // oscuridad + brillo suave del color). Antes había un PointLight casi
  // blanco y fuerte que quemaba el centro en un blob blanco; si quedó uno
  // de una versión anterior, se elimina.
  applyItemState(id: string) {
    const worldObject = this.items.get(id);
    if (!worldObject) return;

    if (worldObject.glowLight) {
      worldObject.glowLight.destroy();
      worldObject.glowLight = null;
    }
  }

  removeItem(id: string) {
    const worldObject = this.items.get(id);

    if (!worldObject) {
      return;
    }

    worldObject.glowLight?.destroy();
    worldObject.surfaceSprites?.forEach((sprite) => sprite.destroy());

    if (!worldObject.surfaceSprites?.includes(worldObject.sprite)) {
      worldObject.sprite.destroy();
    }

    this.animator.unregister(id);
    this.items.delete(id);
    this.invalidateOccupancy();

    if (this.selectedId === id) this.selectedId = null;
  }

  setSpawnVisible(visible: boolean) {
    this.spawnVisible = visible;
    this.items.forEach((worldObject) => {
      if (isSpawnItem(worldObject.item)) worldObject.sprite.setVisible(visible);
    });
  }

  /** Casilla del punto de aparición, si la sala tiene uno. */
  /** El punto de aparición colocado (para moverlo desde el panel). */
  getSpawnObject(): WorldObject | null {
    for (const worldObject of this.items.values()) {
      if (isSpawnItem(worldObject.item)) return worldObject;
    }
    return null;
  }

  getSpawnTile(): { x: number; y: number } | null {
    for (const worldObject of this.items.values()) {
      if (isSpawnItem(worldObject.item)) return { x: worldObject.tileX, y: worldObject.tileY };
    }
    return null;
  }

  getItem(id: string) {
    return this.items.get(id);
  }

  getAll() {
    return [...this.items.values()];
  }

  getItemsAt(tileX: number, tileY: number) {
    return this.getAll().filter((item) =>
      this.occupiedTilesOf(
        item.tileX,
        item.tileY,
        item.item?.worldData,
        item.rotation,
      ).some((tile) => tile.x === tileX && tile.y === tileY),
    );
  }

  // Antes getBlockingTiles()/getOccupiedTiles() recorrían TODOS los items en
  // cada llamada — y se llaman en rutas calientes: cada pixel que cruza el
  // mouse sobre un tile nuevo (updateHoverHighlight → isWalkable) y cada
  // frame en build mode (updateBuildPreviewTint → canPlace). El resultado
  // solo cambia cuando algo se coloca/mueve/rota/elimina, así que se cachea.
  private occupancyCache: Occupancy | null = null;

  /**
   * Aviso de que la ocupación cambió. Lo usa la navegación para mantener su
   * rejilla al día.
   *
   * Es estructural a propósito: `invalidateOccupancy()` es el punto por el
   * que pasan TODOS los cambios de ocupación (alta, baja, mover, rotar,
   * vaciar), así que nadie puede olvidarse de avisar. Antes la colisión
   * dependía de que alguien se acordara de llamar a `refreshPathfinding()`
   * desde fuera, y en la carga inicial ese aviso vivía dentro de un único
   * `.then()` global: si la textura de UN mueble fallaba, la promesa se
   * rechazaba, el aviso no llegaba nunca y la sala entera se quedaba SIN
   * obstáculos.
   */
  private occupancyListener?: () => void;

  setOccupancyListener(listener: (() => void) | undefined) {
    this.occupancyListener = listener;
  }

  invalidateOccupancy() {
    this.occupancyCache = null;
    this.occupancyListener?.();
    // Toda alta/baja/movimiento/rotación pasa por acá: así las paredes que
    // van en fantasma están siempre al día sin que nadie se acuerde de avisar.
    this.applyInteriorView();
  }

  setInteriorView(enabled: boolean) {
    this.interiorView = enabled;
    this.applyInteriorView();
  }

  private isSurfaceObject(worldObject: WorldObject) {
    const worldData = worldObject.item?.worldData;
    return (
      (worldObject.surfaceSprites?.length ?? 0) > 0 ||
      !!worldObject.wallSide ||
      worldData?.kind === "FLOOR" ||
      worldData?.kind === "WALL"
    );
  }

  private applyInteriorView() {
    const next = this.interiorView
      ? ghostedItemIds(
          [...this.items.values()].map((worldObject) => ({
            id: worldObject.roomItemId,
            tileX: worldObject.tileX,
            tileY: worldObject.tileY,
            isSurface: this.isSurfaceObject(worldObject),
          })),
          this.grid.width,
          this.grid.height,
        )
      : new Set<string>();

    // Solo se tocan los que cambian: los demás conservan su alpha.
    const changed = new Set([...this.ghosted, ...next]);
    changed.forEach((id) => {
      const worldObject = this.items.get(id);
      if (!worldObject) return;
      const ghost = next.has(id);
      worldObject.sprite.setAlpha(ghost ? GHOST_ALPHA : 1);
      // Una pared fantasma no atrapa el click: se puede tocar lo de adentro.
      if (worldObject.sprite.input) worldObject.sprite.input.enabled = !ghost;
    });
    this.ghosted = next;
  }

  private computeOccupancyEntries(excludeId?: string): Occupancy {
    const blocking = new Set<string>();
    const occupied = new Set<string>();
    const levels = new Map<string, TileLevelEntry[]>();
    const sideBlocks = new Set<string>();

    this.items.forEach((worldObject, id) => {
      if (id === excludeId) return;

      const worldData = worldObject.item?.worldData;
      const isWallObject =
        worldObject.wallSide ||
        worldData?.placementType === "WALL" ||
        worldData?.kind === "FLOOR" ||
        worldData?.kind === "WALL";

      if (isWallObject || worldObject.state?.surface) return;

      const elevation = worldObject.elevation || 0;
      const collides = worldData?.isCollidable === true && !worldData?.walkable;
      // Bloquea el paso solo si está a la altura del personaje (un techo o un
      // balcón dejan pasar por debajo) y no es una puerta abierta.
      const blocksMovement =
        collides &&
        elevation < WALK_HEAD_CLEARANCE &&
        !isOpenStateKey(this.animator.stateKeyOf(id));

      const tiles = this.occupiedTilesOf(
        worldObject.tileX,
        worldObject.tileY,
        worldData,
        worldObject.rotation,
      );
      const entry: TileLevelEntry = {
        id,
        elevation,
        height: itemLevelHeight(worldData),
        collides,
        singleTile: tiles.length === 1,
        surface: worldData?.allowsStacking === true,
        spawn: isSpawnItem(worldObject.item),
      };

      if (elevation > 0 && (worldData?.canBeStacked || worldData?.allowsStacking)) {
        sideBlocks.add(`${worldObject.tileX},${worldObject.tileY},${elevation}`);
      }

      for (const tile of tiles) {
        const key = `${tile.x},${tile.y}`;
        occupied.add(key);
        if (blocksMovement) blocking.add(key);
        const list = levels.get(key);
        if (list) list.push(entry);
        else levels.set(key, [entry]);
      }
    });

    return { blocking, occupied, levels, sideBlocks };
  }

  private computeOccupancy() {
    this.occupancyCache = this.computeOccupancyEntries();
    return this.occupancyCache;
  }

  // Variante sin caché para el ghost de "mover un mueble ya colocado": el
  // mueble que se está moviendo no puede contarse como ocupando SUS PROPIAS
  // tiles, si no canPlace() siempre lo vería bloqueado por sí mismo.
  getOccupancyExcluding(excludeId: string): Occupancy {
    return this.computeOccupancyEntries(excludeId);
  }

  /** Ocupación completa (cacheada): casillas, tramos de altura y bloques en el aire. */
  getOccupancy(): Occupancy {
    return this.occupancyCache ?? this.computeOccupancy();
  }

  // Tiles intransitables para el pathfinding (solo items colisionables).
  getBlockingTiles(): Set<string> {
    return (this.occupancyCache ?? this.computeOccupancy()).blocking;
  }

  // Tiles ocupados por CUALQUIER item colocado, sea o no colisionable.
  // PlacementValidator.canPlace() necesita esto para no permitir apilar
  // copias ilimitadas de un item no colisionable en el mismo lugar.
  getOccupiedTiles(): Set<string> {
    return (this.occupancyCache ?? this.computeOccupancy()).occupied;
  }

  /**
   * Punto de apoyo que decide la profundidad de un item.
   *
   * Para un item apilado (parentRoomItemId) se hereda el del item base
   * (recursivo): un item 1x1 apoyado sobre la tile trasera de una mesa
   * grande debe quedar en la MISMA línea de profundidad que la mesa, y que
   * sólo la elevación decida el orden dentro de esa línea. Si se calculara
   * desde su propia tile quedaría detrás de la mesa aunque visualmente esté
   * encima.
   *
   * Para el resto, es el ancla del footprint completo, cuyo tile frontal es
   * el de mayor (tx + ty) — el frontal isométrico real. Antes se tomaba el
   * de mayor ty, que coincide en footprints rectos pero no en forma de L.
   */
  private getDepthAnchor(worldObject: WorldObject): { x: number; y: number } {
    const parentId = worldObject.parentRoomItemId;
    if (parentId) {
      const parent = this.items.get(parentId);
      if (parent) return this.getDepthAnchor(parent);
    }

    const anchor = this.groundAnchorFor(
      worldObject.tileX,
      worldObject.tileY,
      worldObject.item?.worldData,
      worldObject.rotation,
    );

    // La X del depth es la del TILE FRONTAL, no el centro del bounding box
    // del footprint: el desempate dentro de una línea de profundidad se hace
    // por la X de pantalla de ese tile.
    const front = this.grid.groundAnchor(
      anchor.frontTile.x,
      anchor.frontTile.y,
    );

    return front ?? { x: anchor.x, y: anchor.y };
  }

  private updateSingleItemDepth(worldObject: WorldObject) {
    const worldData = worldObject.item?.worldData;
    const isSurface =
      worldObject.state?.surface ||
      worldData?.kind === "FLOOR" ||
      worldData?.kind === "WALL";

    if (isSurface || worldObject.wallSide) return;

    // Plano en el piso: siempre debajo de quien esté parado encima.
    if (isSpawnItem(worldObject.item)) {
      worldObject.sprite.setDepth(FLOOR_SURFACE_DEPTH + 0.5);
      return;
    }

    const anchor = this.getDepthAnchor(worldObject);

    worldObject.sprite.setDepth(
      depthFromGroundPoint(this.grid, anchor.x, anchor.y, worldObject.elevation),
    );
  }

  updateItemDepth(id: string) {
    const worldObject = this.items.get(id);
    if (worldObject) this.updateSingleItemDepth(worldObject);
  }

  updateDepths() {
    this.items.forEach((worldObject) => this.updateSingleItemDepth(worldObject));
  }

  getStackTarget(tileX: number, tileY: number) {
    return this.getAll()
      .filter((item) => {
        if (!item.item?.worldData?.allowsStacking) return false;
        const surface = getDirectionalSurface(item.item.worldData, item.rotation);
        const tiles = surface.occupied.length
          ? toWorldTiles(item.tileX, item.tileY, surface)
          : this.occupiedTilesOf(
              item.tileX,
              item.tileY,
              item.item.worldData,
              item.rotation,
            );
        return tiles.some((tile) => tile.x === tileX && tile.y === tileY);
      })
      .sort((a, b) => b.elevation - a.elevation)[0];
  }

  getHighestItemAt(tileX: number, tileY: number) {
    return this.getItemsAt(tileX, tileY).sort(
      (a, b) => b.elevation - a.elevation,
    )[0];
  }

  clear() {
    this.items.forEach((item) => {
      item.glowLight?.destroy();
      item.surfaceSprites?.forEach((sprite) => sprite.destroy());
      if (!item.surfaceSprites?.includes(item.sprite)) {
        item.sprite.destroy();
      }
    });

    this.animator.destroy();
    this.items.clear();
    this.invalidateOccupancy();
    this.selectedId = null;
  }
}
