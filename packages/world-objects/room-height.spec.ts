import {
  ROOM_MAX_ELEVATION,
  WALK_HEAD_CLEARANCE,
  isOpenStateKey,
  itemLevelHeight,
  levelsOverlap,
} from './room-height';

describe('alturas de la sala', () => {
  it('el tope alcanza un techo de primer piso (nivel 8) y un segundo piso', () => {
    expect(ROOM_MAX_ELEVATION).toBeGreaterThanOrEqual(16);
    // Orden de dibujado: 16 niveles x 50 debe quedar dentro de una fila (1000).
    expect(ROOM_MAX_ELEVATION * 50).toBeLessThan(1000);
  });

  it('un techo arriba de la altura libre no tapa el paso', () => {
    expect(WALK_HEAD_CLEARANCE).toBeLessThanOrEqual(8);
  });

  it('tramos de altura: se pisan solo si se cruzan', () => {
    // bloque en el suelo (0-2) y techo en el 8: no se pisan
    expect(levelsOverlap(0, 2, 8, 1)).toBe(false);
    // bloque 0-2 y otro bloque en el 1: se pisan
    expect(levelsOverlap(0, 2, 1, 2)).toBe(true);
    // pegados (0-2 y 2-4): no se pisan
    expect(levelsOverlap(0, 2, 2, 2)).toBe(false);
  });

  it('alto en niveles: mínimo 1', () => {
    expect(itemLevelHeight({ stackHeight: 2 })).toBe(2);
    expect(itemLevelHeight({ stackHeight: 0 })).toBe(1);
    expect(itemLevelHeight(null)).toBe(1);
  });

  it('puertas: OPEN o ABIERTA dejan pasar', () => {
    expect(isOpenStateKey('OPEN')).toBe(true);
    expect(isOpenStateKey('ABIERTA')).toBe(true);
    expect(isOpenStateKey('CLOSED')).toBe(false);
    expect(isOpenStateKey('OPENING')).toBe(false);
    expect(isOpenStateKey(null)).toBe(false);
  });
});
