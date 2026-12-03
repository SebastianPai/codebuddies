import Phaser from "phaser";
import { itemLevelHeight, levelsOverlap } from "@codebuddies/world-objects";
import type { LobbySceneType } from "../types/LobbySceneType";
import type { WorldObject } from "../types/WorldObject";
import { getDirectionalFootprint, toWorldTiles } from "./IsoFootprint";
import { loadTextureOnce } from "../utils/phaserAssetCache";
import { getSpriteOffset } from "../utils/tileAnchor";
import {
  getSpriteFrameHeight,
  getSpriteFrameIndex,
  getSpriteFrameWidth,
} from "../utils/spriteFrames";
import { BUILD_PREVIEW_DEPTH, WORLD_OVERLAY_DEPTH } from "../utils/depth";
import { depthFromTile } from "../iso/IsoDepth";
import { isSpawnItem } from "../utils/spawnPoint";

/**
 * Copiar y pegar un grupo de piezas (una casa entera).
 *
 *   1. "Copiar zona": se arrastra un rectángulo de casillas. Se copian las
 *      piezas que caen ENTERAS dentro, con su altura, giro y color.
 *   2. Queda en modo pegar: un fantasma con todas las piezas sigue al mouse,
 *      verde si cabe y rojo si choca. Clic = pegar (un solo evento
 *      room:items:paste, todo o nada en el servidor). Se puede pegar varias
 *      veces; ESC termina.
 *
 * Lo copiado se guarda en el navegador para pegarlo también en otra sala.
 *
 * Costo: el fantasma se arma una sola vez al entrar a pegar y solo se
 * recoloca (y se revalida) cuando el cursor cambia de casilla.
 */

export type ClipboardPiece = {
  itemId: string;
  item: any;
  dx: number;
  dy: number;
  elevation: number;
  rotation: number;
  color: number | null;
  ref: string;
  parentRef: string | null;
};

export type GroupClipboardState = {
  mode: "idle" | "select" | "paste";
  count: number;
  valid: boolean;
  pending: boolean;
  message: string | null;
};

const STORAGE_KEY = "cb:group-clipboard:v1";
const MAX_PIECES = 400;

function emitState(state: GroupClipboardState) {
  window.dispatchEvent(new CustomEvent("build:group:state", { detail: state }));
}

export default class GroupClipboard {
  private scene: LobbySceneType;

  private mode: GroupClipboardState["mode"] = "idle";

  private pieces: ClipboardPiece[] = [];

  private selectStart: { x: number; y: number } | null = null;

  private selectEnd: { x: number; y: number } | null = null;

  private graphics?: Phaser.GameObjects.Graphics;

  private ghosts: Array<{ piece: ClipboardPiece; sprite: Phaser.GameObjects.Sprite }> = [];

  private origin: { x: number; y: number } | null = null;

  private valid = false;

  private pending = false;

  private message: string | null = null;

  constructor(scene: LobbySceneType) {
    this.scene = scene;
    this.pieces = this.loadStored();
  }

  isActive() {
    return this.mode !== "idle";
  }

  hasClipboard() {
    return this.pieces.length > 0;
  }

  private get grid() {
    return this.scene.isoGrid;
  }

  private get roomItems(): any {
    return (this.scene as any).roomItems;
  }

  private get socket(): any {
    return (this.scene.game as any).socket;
  }

  private publish() {
    emitState({
      mode: this.mode,
      count: this.pieces.length,
      valid: this.valid,
      pending: this.pending,
      message: this.message,
    });
  }

  // ─────────────────────────────── modos ───────────────────────────────

  startSelect() {
    this.cancel(false);
    (this.scene as any).buildSystem?.stop?.();
    this.mode = "select";
    this.message = null;
    this.ensureGraphics();
    this.publish();
  }

  startPaste() {
    if (!this.pieces.length) {
      this.message = "noClipboard";
      this.publish();
      return;
    }
    this.cancel(false);
    (this.scene as any).buildSystem?.stop?.();
    this.mode = "paste";
    this.message = null;
    this.ensureGraphics();
    void this.buildGhosts();
    this.publish();
  }

  cancel(publish = true) {
    this.mode = "idle";
    this.selectStart = null;
    this.selectEnd = null;
    this.origin = null;
    this.pending = false;
    this.destroyGhosts();
    this.graphics?.clear();
    if (publish) this.publish();
  }

  // ─────────────────────────────── entrada ───────────────────────────────

  /** Devuelve true si consumió el evento (la escena no debe caminar). */
  handlePointerDown(pointer: Phaser.Input.Pointer): boolean {
    if (this.mode === "idle" || !this.grid) return false;
    const tile = this.grid.pointerToTile(this.scene.cameras.main, pointer);

    if (this.mode === "select") {
      if (tile) {
        this.selectStart = { x: tile.x, y: tile.y };
        this.selectEnd = { x: tile.x, y: tile.y };
        this.drawSelection();
      }
      return true;
    }

    if (this.mode === "paste") {
      if (tile) this.moveGhostTo(tile.x, tile.y);
      this.paste();
      return true;
    }
    return false;
  }

  handlePointerMove(pointer: Phaser.Input.Pointer) {
    if (this.mode === "idle" || !this.grid) return;
    const tile = this.grid.pointerToTile(this.scene.cameras.main, pointer);
    if (!tile) return;

    if (this.mode === "select" && this.selectStart && pointer.isDown) {
      if (this.selectEnd?.x === tile.x && this.selectEnd?.y === tile.y) return;
      this.selectEnd = { x: tile.x, y: tile.y };
      this.drawSelection();
      return;
    }

    if (this.mode === "paste") this.moveGhostTo(tile.x, tile.y);
  }

  handlePointerUp() {
    if (this.mode !== "select" || !this.selectStart || !this.selectEnd) return;
    const start = this.selectStart;
    const end = this.selectEnd;
    this.selectStart = null;
    this.selectEnd = null;
    this.copyRect(
      Math.min(start.x, end.x),
      Math.min(start.y, end.y),
      Math.max(start.x, end.x),
      Math.max(start.y, end.y),
    );
  }

  // ─────────────────────────────── copiar ───────────────────────────────

  private copyRect(minX: number, minY: number, maxX: number, maxY: number) {
    const all: WorldObject[] = this.roomItems?.getAll?.() ?? [];
    const inside = (x: number, y: number) =>
      x >= minX && x <= maxX && y >= minY && y <= maxY;

    const picked = all.filter((worldObject) => {
      const worldData = worldObject.item?.worldData;
      if (!worldData || worldObject.wallSide || worldObject.state?.surface) return false;
      if (worldData.placementType === "WALL" || worldData.kind === "WALL") return false;
      if (isSpawnItem(worldObject.item)) return false;
      const tiles = toWorldTiles(
        worldObject.tileX,
        worldObject.tileY,
        getDirectionalFootprint(worldData, worldObject.rotation),
      );
      return tiles.every((tile) => inside(tile.x, tile.y));
    });

    if (!picked.length) {
      this.message = "emptySelection";
      this.graphics?.clear();
      this.publish();
      return;
    }
    if (picked.length > MAX_PIECES) {
      this.message = "tooMany";
      this.graphics?.clear();
      this.publish();
      return;
    }

    const ids = new Set(picked.map((worldObject) => worldObject.roomItemId));
    this.pieces = picked.map((worldObject) => ({
      itemId: worldObject.item.id,
      item: worldObject.item,
      dx: worldObject.tileX - minX,
      dy: worldObject.tileY - minY,
      elevation: worldObject.elevation || 0,
      rotation: worldObject.rotation || 0,
      color: (worldObject as any).color ?? null,
      ref: worldObject.roomItemId,
      parentRef:
        worldObject.parentRoomItemId && ids.has(worldObject.parentRoomItemId)
          ? worldObject.parentRoomItemId
          : null,
    }));
    this.store();
    this.startPaste();
  }

  // ─────────────────────────────── pegar ───────────────────────────────

  private paste() {
    if (this.pending || !this.origin) return;
    if (!this.valid) {
      this.message = "blocked";
      this.publish();
      return;
    }
    const socket = this.socket;
    if (!socket) return;

    this.pending = true;
    this.message = null;
    this.publish();

    const done = (message: string | null) => {
      socket.off("room:items:pasted", onOk);
      socket.off("room:items:paste:error", onError);
      clearTimeout(timer);
      this.pending = false;
      this.message = message;
      // Lo recién pegado ocupa: se revalida en el mismo lugar.
      if (this.origin) this.moveGhostTo(this.origin.x, this.origin.y, true);
      this.publish();
    };
    const onOk = () => done("pasted");
    const onError = (error: { message?: string }) => done(error?.message || "error");
    const timer = setTimeout(() => done("error"), 20000);
    socket.on("room:items:pasted", onOk);
    socket.on("room:items:paste:error", onError);

    socket.emit("room:items:paste", {
      roomId: (this.scene.game as any).roomId,
      x: this.origin.x,
      y: this.origin.y,
      pieces: this.pieces.map(({ item: _item, ...piece }) => piece),
    });
  }

  // ─────────────────────────────── fantasma ───────────────────────────────

  private async buildGhosts() {
    this.destroyGhosts();
    const grid = this.grid;
    if (!grid) return;
    const mode = this.mode;

    const sorted = [...this.pieces].sort((a, b) => a.elevation - b.elevation);
    for (const piece of sorted) {
      const url = piece.item?.imageUrl ?? piece.item?.worldData?.spriteSheetUrl;
      if (!url) continue;
      let key: string;
      try {
        key = await loadTextureOnce(this.scene, url);
      } catch {
        continue;
      }
      // Se canceló o cambió de modo mientras cargaban las texturas.
      if (this.mode !== mode || mode !== "paste") return;

      const worldData = piece.item.worldData;
      const frameWidth = getSpriteFrameWidth(worldData);
      const frameHeight = getSpriteFrameHeight(worldData);
      const frameIndex = getSpriteFrameIndex(piece.rotation, worldData);
      const texture = this.scene.textures.get(key);
      const frameName = `${key}-build-frame-${frameIndex}`;
      if (!texture.has(frameName)) {
        texture.add(frameName, 0, frameWidth * frameIndex, 0, frameWidth, frameHeight);
      }
      const sprite = this.scene.add
        .sprite(0, 0, key, frameName)
        .setOrigin(0.5, 1)
        .setAlpha(0.65);
      if (worldData?.kind === "FLOOR") sprite.setDisplaySize(grid.tileWidth, grid.tileHeight);
      this.ghosts.push({ piece, sprite });
    }
    if (this.origin) this.moveGhostTo(this.origin.x, this.origin.y, true);
  }

  private destroyGhosts() {
    this.ghosts.forEach(({ sprite }) => sprite.destroy());
    this.ghosts = [];
  }

  private moveGhostTo(x: number, y: number, force = false) {
    if (!force && this.origin?.x === x && this.origin?.y === y) return;
    this.origin = { x, y };
    const grid = this.grid;
    if (!grid) return;

    this.valid = this.validate(x, y);

    for (const { piece, sprite } of this.ghosts) {
      const worldData = piece.item.worldData;
      const tiles = toWorldTiles(
        x + piece.dx,
        y + piece.dy,
        getDirectionalFootprint(worldData, piece.rotation),
      );
      const anchor = grid.footprintAnchor(tiles) ?? grid.groundAnchor(x + piece.dx, y + piece.dy);
      if (!anchor) {
        sprite.setVisible(false);
        continue;
      }
      const offset = getSpriteOffset(worldData, piece.rotation);
      sprite
        .setVisible(true)
        .setPosition(anchor.x + offset.x, anchor.y - piece.elevation * grid.elevationStep + offset.y)
        // Encima del mundo, pero ordenadas entre sí como se verán.
        .setDepth(BUILD_PREVIEW_DEPTH + depthFromTile(x + piece.dx, y + piece.dy, piece.elevation) / 1e7)
        .setTint(this.valid ? 0x88ffaa : 0xff6666);
    }

    this.drawFootprints(x, y);
    this.publish();
  }

  /**
   * Misma regla que RoomItemsService.pasteItems: cada casilla dentro del
   * suelo y sin nada a la misma altura; los pisos solo chocan con otro piso.
   */
  private validate(x: number, y: number): boolean {
    const grid = this.grid;
    if (!grid) return false;
    const { levels } = this.roomItems.getOccupancy();
    const floors = new Set<string>();
    for (const worldObject of this.roomItems.getAll() as WorldObject[]) {
      if (worldObject.item?.worldData?.kind !== "FLOOR" || worldObject.state?.surface) continue;
      toWorldTiles(
        worldObject.tileX,
        worldObject.tileY,
        getDirectionalFootprint(worldObject.item.worldData, worldObject.rotation),
      ).forEach((tile) => floors.add(`${tile.x},${tile.y}`));
    }

    for (const piece of this.pieces) {
      const worldData = piece.item?.worldData;
      const height = itemLevelHeight(worldData);
      const tiles = toWorldTiles(
        x + piece.dx,
        y + piece.dy,
        getDirectionalFootprint(worldData, piece.rotation),
      );
      for (const tile of tiles) {
        if (!grid.contains(tile.x, tile.y) || !grid.isFloorTile(tile.x, tile.y)) return false;
        const key = `${tile.x},${tile.y}`;
        if (worldData?.kind === "FLOOR") {
          if (floors.has(key)) return false;
          continue;
        }
        const clash = (levels.get(key) ?? []).some((entry: any) =>
          levelsOverlap(entry.elevation, entry.height, piece.elevation, height),
        );
        if (clash) return false;
      }
    }
    return true;
  }

  // ─────────────────────────────── dibujo ───────────────────────────────

  private ensureGraphics() {
    if (!this.graphics) {
      this.graphics = this.scene.add.graphics().setDepth(WORLD_OVERLAY_DEPTH);
    }
  }

  private drawDiamond(x: number, y: number, color: number, alpha: number) {
    const diamond = this.grid?.groundDiamond(x, y);
    if (!diamond || !this.graphics) return;
    this.graphics.fillStyle(color, alpha);
    this.graphics.fillPoints(
      diamond.map((point) => new Phaser.Geom.Point(point.x, point.y)),
      true,
    );
  }

  private drawSelection() {
    if (!this.graphics || !this.selectStart || !this.selectEnd) return;
    this.graphics.clear();
    const minX = Math.min(this.selectStart.x, this.selectEnd.x);
    const maxX = Math.max(this.selectStart.x, this.selectEnd.x);
    const minY = Math.min(this.selectStart.y, this.selectEnd.y);
    const maxY = Math.max(this.selectStart.y, this.selectEnd.y);
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) this.drawDiamond(tx, ty, 0x4da3ff, 0.28);
    }
  }

  private drawFootprints(x: number, y: number) {
    if (!this.graphics) return;
    this.graphics.clear();
    const seen = new Set<string>();
    const color = this.valid ? 0x55ff77 : 0xff4444;
    for (const piece of this.pieces) {
      if (piece.elevation > 0) continue;
      const tiles = toWorldTiles(
        x + piece.dx,
        y + piece.dy,
        getDirectionalFootprint(piece.item?.worldData, piece.rotation),
      );
      for (const tile of tiles) {
        const key = `${tile.x},${tile.y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        this.drawDiamond(tile.x, tile.y, color, 0.22);
      }
    }
  }

  // ─────────────────────────────── guardado ───────────────────────────────

  private store() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.pieces));
    } catch {
      // Sin almacenamiento (modo privado, lleno): queda solo en memoria.
    }
  }

  private loadStored(): ClipboardPiece[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed.slice(0, MAX_PIECES) : [];
    } catch {
      return [];
    }
  }

  destroy() {
    this.cancel(false);
    this.graphics?.destroy();
    this.graphics = undefined;
  }
}
