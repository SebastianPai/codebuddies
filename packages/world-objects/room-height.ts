/**
 * Alturas de una sala, en UN solo lugar para la API y el juego.
 *
 * Un nivel de elevación = medio alto de casilla (16 px con casillas de
 * 64x32). Un bloque de 64x64 ocupa 2 niveles (stackHeight 2).
 */

/**
 * Nivel más alto en el que puede quedar un objeto (apilado o pegado al
 * costado de otro). 16 niveles = 8 bloques: alcanza para dos pisos con
 * techo. Antes era 5 y un techo de primer piso (nivel 8) no cabía.
 *
 * Límite del orden de dibujado: elevación · DEPTH_ELEVATION_STEP debe ser
 * menor que DEPTH_ROW_STEP (ver apps/game/src/game/iso/IsoDepth.ts).
 */
export const ROOM_MAX_ELEVATION = 16;

/**
 * Altura libre para caminar por debajo. Un objeto cuya base está en este
 * nivel o más arriba (un techo, un balcón, una viga) no bloquea la casilla
 * del suelo: el personaje pasa por debajo. 4 niveles = 2 bloques = 64 px.
 */
export const WALK_HEAD_CLEARANCE = 4;

/** Cuántos objetos pueden compartir una casilla al mismo nivel. */
export const MAX_ITEMS_PER_TILE_LEVEL = 3;

/** Estado de behavior que deja pasar (puerta, portón, persiana abiertos). */
export function isOpenStateKey(stateKey: string | null | undefined): boolean {
  return !!stateKey && /^(OPEN|ABIERTA|ABIERTO)$/i.test(stateKey);
}

/** Alto en niveles de un objeto (como mínimo 1). */
export function itemLevelHeight(worldData: { stackHeight?: number | null } | null | undefined): number {
  return Math.max(1, Number(worldData?.stackHeight) || 1);
}

/** ¿Se pisan los tramos de altura [aBase, aBase+aHeight) y [bBase, bBase+bHeight)? */
export function levelsOverlap(
  aBase: number,
  aHeight: number,
  bBase: number,
  bHeight: number,
): boolean {
  return aBase < bBase + bHeight && bBase < aBase + aHeight;
}
