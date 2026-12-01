// Planes de Pro que se venden con Wompi (pesos colombianos). Es Pro
// PREPAGO: se paga un mes o un año y no se renueva solo. Así no hay que
// guardar tarjetas ni cobrar cada mes, y comprar de nuevo antes de que se
// venza suma el tiempo al que ya queda.
//
// Los precios se pueden cambiar sin tocar código con WOMPI_PRO_MONTHLY_COP y
// WOMPI_PRO_YEARLY_COP (en pesos enteros, sin centavos).

export type WompiPlanKey = 'pro_monthly' | 'pro_yearly';

export interface WompiPlan {
  key: WompiPlanKey;
  amountCop: number;
  months: number;
}

const DEFAULT_MONTHLY_COP = 19900;
const DEFAULT_YEARLY_COP = 179900;

function envCop(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isInteger(raw) && raw >= 1500 ? raw : fallback;
}

export function getWompiPlans(): Record<WompiPlanKey, WompiPlan> {
  return {
    pro_monthly: {
      key: 'pro_monthly',
      amountCop: envCop('WOMPI_PRO_MONTHLY_COP', DEFAULT_MONTHLY_COP),
      months: 1,
    },
    pro_yearly: {
      key: 'pro_yearly',
      amountCop: envCop('WOMPI_PRO_YEARLY_COP', DEFAULT_YEARLY_COP),
      months: 12,
    },
  };
}

export function isWompiPlanKey(value: unknown): value is WompiPlanKey {
  return value === 'pro_monthly' || value === 'pro_yearly';
}

// Suma meses de calendario (31 ene + 1 mes = 28/29 feb, no 3 mar).
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}
