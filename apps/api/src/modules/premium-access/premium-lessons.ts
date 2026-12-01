import { Difficulty } from '@prisma/client';

// Qué parte de cada curso se practica gratis: 70 % en los fáciles y 50 % en
// los demás. La teoría se lee siempre; el resto de ejercicios pide Pro.
//
// Se enciende solo si ya se puede pagar (llave real de Wompi) Y hay una fecha
// en PREMIUM_LESSONS_FROM (ISO). Las cuentas creadas antes de esa fecha
// conservan todo gratis. Sin alguna de las dos, todo es gratis.

export function premiumLessonsFrom(): Date | null {
  if (!(process.env.WOMPI_PUBLIC_KEY ?? '').startsWith('pub_prod_')) return null;
  if (!process.env.WOMPI_INTEGRITY_SECRET) return null;
  const raw = process.env.PREMIUM_LESSONS_FROM;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

// El medio se redondea hacia abajo (17 lecciones al 50 % son 8 gratis).
export function freeLessonCount(difficulty: Difficulty, total: number): number {
  const ratio = difficulty === Difficulty.EASY ? 0.7 : 0.5;
  return Math.max(1, Math.ceil(total * ratio - 0.5));
}

// El número que ve la web ("Gratis" en el catálogo, datos para Google).
export function effectiveFreeLimit(
  course: { difficulty: Difficulty; freeLimit: number },
  total: number,
): number {
  return premiumLessonsFrom()
    ? freeLessonCount(course.difficulty, total)
    : course.freeLimit;
}
