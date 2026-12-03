import RoomItemsManager from "./RoomItemsManager";
import {
  getDirectionalFootprint,
  getFootprintSize,
  toWorldTiles,
} from "./IsoFootprint";
import type IsoGrid from "../iso/IsoGrid";
import { depthFromTile } from "../iso/IsoDepth";
import {
  MAX_ITEMS_PER_TILE_LEVEL,
  ROOM_MAX_ELEVATION,
  itemLevelHeight,
  levelsOverlap,
} from "@codebuddies/world-objects";
import type { TileLevelEntry } from "./RoomItemsManager";
import { isSpawnItem } from "../utils/spawnPoint";

// Tope de altura compartido con la API (ver room-height.ts). Cada nivel suma
// 50 al depth y una fila entera son 1000: 16 niveles = 800, sin invadir la
// fila siguiente.
const DEFAULT_MAX_STACK_HEIGHT = ROOM_MAX_ELEVATION;

/** Piezas de la lista que se cruzan con el tramo [base, base+alto). */
function atLevel(
  list: TileLevelEntry[] | undefined,
  base: number,
  height: number,
  ignoreId?: string,
): TileLevelEntry[] {
  if (!list) return [];
  return list.filter(
    (entry) =>
      entry.id !== ignoreId &&
      levelsOverlap(entry.elevation, entry.height, base, height),
  );
}

/**
 * Misma regla que RoomItemsService.canShareTile: hasta
 * MAX_ITEMS_PER_TILE_LEVEL piezas de 1x1 por casilla y nivel, y como mucho
 * una que bloquee el paso (baranda + maceta sí, dos sillas no).
 */
function canShareTile(
  sameLevel: TileLevelEntry[],
  newCollides: boolean,
  newIsSpawn = false,
  newIsSurface = false,
): boolean {
  if (sameLevel.length === 0) return true;
  // El punto de aparición no comparte casilla (ver RoomItemsService).
  if (newIsSpawn || sameLevel.some((entry) => entry.spawn)) return false;
  // Bloques, losas y mesas ocupan la casilla entera.
  if (newIsSurface || sameLevel.some((entry) => entry.surface)) return false;
  if (sameLevel.length + 1 > MAX_ITEMS_PER_TILE_LEVEL) return false;
  let collidable = newCollides ? 1 : 0;
  for (const entry of sameLevel) {
    if (!entry.singleTile) return false;
    if (entry.collides) collidable++;
  }
  return collidable <= 1;
}

// Casilla vecina de un bloque donde pegar otro bloque "en el aire", a la
// misma altura que el vecino (como poner un cubo en la cara lateral de otro).
export interface PlacementResult {
  ok: boolean;
  /** Altura a la que quedaría. */
  elevation: number;
  /** ¿Va apilada sobre otra pieza? */
  stacked: boolean;
}

export interface SideAttachTarget {
  x: number;
  y: number;
  elevation: number;
}

const SIDE_NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export default class PlacementValidator {
  private grid?: IsoGrid;

  private roomItems?: RoomItemsManager;

  configure(grid: IsoGrid, roomItems: RoomItemsManager) {
    this.grid = grid;
    this.roomItems = roomItems;
  }

  // excludeRoomItemId: al mover un mueble YA colocado, sus propias tiles no
  // deben contar como "ocupadas por otro" — si no, canPlace() lo vería
  // bloqueado por sí mismo apenas empieza a arrastrarse.
  canPlace(
    x: number,
    y: number,
    item: any,
    rotation = 0,
    excludeRoomItemId?: string,
    movingElevation = 0,
  ): boolean {
    return this.resolvePlacement(x, y, item, rotation, excludeRoomItemId, movingElevation).ok;
  }

  /**
   * Dónde quedaría `item` en la casilla (x,y): si cabe, a qué altura y si va
   * apilado. Es la ÚNICA regla del cliente — la usan el color del fantasma,
   * su altura en pantalla y canPlace — y repite la de
   * RoomItemsService.placeItem/moveItem:
   *
   *   1. Si en el suelo no hay nada a la altura de la pieza (lo de arriba,
   *      como un techo, no estorba), va al suelo.
   *   2. Si en el suelo hay algo con superficie (bloque, mesa), se apila
   *      sobre lo más alto con superficie.
   *   3. Si no, comparte la casilla (canShareTile).
   *
   * Al MOVER, la pieza conserva su altura y solo se mira que no choque.
   */
  resolvePlacement(
    x: number,
    y: number,
    item: any,
    rotation = 0,
    excludeRoomItemId?: string,
    movingElevation = 0,
  ): PlacementResult {
    const no: PlacementResult = { ok: false, elevation: 0, stacked: false };
    if (!this.grid || !this.roomItems) return no;
    if (!item) return no;
    if (!this.grid.contains(x, y)) return no;

    const worldData = item.worldData;
    const placementType = worldData?.placementType ?? "FLOOR";

    if (placementType === "WALL") return { ok: true, elevation: 0, stacked: false };

    const footprint = getDirectionalFootprint(worldData, rotation);
    const occupancy = excludeRoomItemId
      ? this.roomItems.getOccupancyExcluding(excludeRoomItemId)
      : this.roomItems.getOccupancy();

    // Lo que hay en TODAS las casillas de la huella, sin repetir.
    const seen = new Set<string>();
    const present: TileLevelEntry[] = [];
    for (const tile of toWorldTiles(x, y, footprint)) {
      // Misma autoridad de suelo que la navegación: un mueble no se puede
      // colocar sobre una casilla que no es suelo (antes bastaba con que
      // hubiera CUALQUIER tile pintado, piezas de pared incluidas).
      if (!this.grid.isFloorTile(tile.x, tile.y)) return no;
      for (const entry of occupancy.levels.get(`${tile.x},${tile.y}`) ?? []) {
        if (seen.has(entry.id)) continue;
        seen.add(entry.id);
        present.push(entry);
      }
    }

    const newHeight = itemLevelHeight(worldData);
    const size = getFootprintSize(footprint);
    const singleTile = size.width === 1 && size.height === 1;
    const newCollides = worldData?.isCollidable === true && !worldData?.walkable;
    const newIsSpawn = isSpawnItem(item);
    const newIsSurface = worldData?.allowsStacking === true;

    if (excludeRoomItemId) {
      const sameLevel = atLevel(present, movingElevation, newHeight);
      const ok =
        sameLevel.length === 0 ||
        (singleTile && canShareTile(sameLevel, newCollides, newIsSpawn, newIsSurface));
      return { ok, elevation: movingElevation, stacked: false };
    }

    const onGround = atLevel(present, 0, newHeight);
    if (onGround.length === 0) return { ok: true, elevation: 0, stacked: false };

    if (onGround.some((entry) => entry.surface)) {
      const stackTarget = this.roomItems.getStackTarget(x, y);
      if (!stackTarget || !worldData?.canBeStacked || !singleTile) return no;
      const targetData = stackTarget.item?.worldData;
      const nextElevation =
        stackTarget.elevation + (targetData?.stackHeight ?? 1);
      const maxStackHeight = Math.min(
        targetData?.maxStackHeight || DEFAULT_MAX_STACK_HEIGHT,
        DEFAULT_MAX_STACK_HEIGHT,
      );
      if (nextElevation > maxStackHeight) return no;
      const ok = canShareTile(
        atLevel(present, nextElevation, newHeight, stackTarget.roomItemId),
        newCollides,
        newIsSpawn,
        newIsSurface,
      );
      return { ok, elevation: nextElevation, stacked: true };
    }

    if (!singleTile) return no;
    return {
      ok: canShareTile(onGround, newCollides, newIsSpawn, newIsSurface),
      elevation: 0,
      stacked: false,
    };
  }

  /**
   * Busca dónde pegar `item` al costado de otro bloque, flotando.
   *
   * El cursor apunta a un punto de pantalla; un objeto a elevación h se
   * dibuja h·elevationStep más arriba que su casilla, así que para cada h se
   * baja el punto esa distancia y se mira qué casilla cae ahí. Vale si esa
   * casilla es suelo de la sala (no se sale del mapa), está libre y tiene
   * al lado (4 vecinos) un bloque exactamente a esa altura. Si hay varias,
   * gana la que se dibuja más adelante (la que el jugador ve bajo el cursor).
   *
   * Solo para bloques 1x1 apilables y alturas ≥ 1: a altura 0 es colocar en
   * el suelo normal. El servidor repite la misma validación.
   */
  findSideAttach(
    worldX: number,
    worldY: number,
    item: any,
    rotation = 0,
  ): SideAttachTarget | null {
    if (!this.grid || !this.roomItems || !item) return null;

    const worldData = item.worldData;
    if (!worldData?.canBeStacked) return null;
    if ((worldData.placementType ?? "FLOOR") === "WALL") return null;

    const size = getFootprintSize(getDirectionalFootprint(worldData, rotation));
    if (size.width !== 1 || size.height !== 1) return null;

    // Todo sale de la ocupación cacheada: este método corre con cada
    // movimiento del mouse en modo construir y antes recorría todos los
    // objetos de la sala cada vez.
    const { sideBlocks, levels } = this.roomItems.getOccupancy();
    if (sideBlocks.size === 0) return null;

    const newHeight = itemLevelHeight(worldData);
    let best: SideAttachTarget | null = null;
    let bestDepth = -Infinity;

    for (let h = 1; h <= DEFAULT_MAX_STACK_HEIGHT; h++) {
      const tile = this.grid.worldToTileFloored(
        worldX,
        worldY + h * this.grid.elevationStep,
      );
      if (!tile || !this.grid.contains(tile.x, tile.y)) continue;
      if (!this.grid.isFloorTile(tile.x, tile.y)) continue;

      // La casilla puede tener cosas debajo o encima (un techo sobre una
      // silla), pero nada en el tramo de altura de la pieza nueva.
      if (atLevel(levels.get(`${tile.x},${tile.y}`), h, newHeight).length > 0) {
        continue;
      }

      const touchesBlock = SIDE_NEIGHBORS.some(([dx, dy]) =>
        sideBlocks.has(`${tile.x + dx},${tile.y + dy},${h}`),
      );
      if (!touchesBlock) continue;

      const depth = depthFromTile(tile.x, tile.y, h);
      if (depth > bestDepth) {
        bestDepth = depth;
        best = { x: tile.x, y: tile.y, elevation: h };
      }
    }

    return best;
  }
}
