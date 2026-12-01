import { createHash, timingSafeEqual } from 'crypto';

// Firmas de Wompi (docs.wompi.co, Colombia). Funciones puras para poder
// probarlas sin red ni base de datos.

// Web Checkout: SHA256("<reference><amountInCents><currency><integritySecret>").
export function integritySignature(
  reference: string,
  amountInCents: number,
  currency: string,
  integritySecret: string,
): string {
  return createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${integritySecret}`)
    .digest('hex');
}

export interface WompiEventBody {
  event?: string;
  data?: Record<string, unknown>;
  signature?: { properties?: string[]; checksum?: string };
  timestamp?: number;
  environment?: string;
}

function readPath(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (acc, key) =>
        acc && typeof acc === 'object'
          ? (acc as Record<string, unknown>)[key]
          : undefined,
      obj,
    );
}

// Eventos: se concatenan los valores de signature.properties (leídos de
// `data`, en el orden que manda Wompi, sin lista fija), luego `timestamp` y
// el secreto de eventos; SHA256 en hex. Wompi lo muestra en mayúsculas, así
// que se compara sin distinguir mayúsculas.
export function eventChecksum(
  body: WompiEventBody,
  eventsSecret: string,
): string | null {
  const properties = body.signature?.properties;
  if (!Array.isArray(properties) || body.timestamp === undefined) return null;
  const values = properties.map((p) => {
    const v = readPath(body.data, p);
    return v === undefined || v === null ? '' : String(v);
  });
  return createHash('sha256')
    .update(`${values.join('')}${body.timestamp}${eventsSecret}`)
    .digest('hex');
}

export function isValidEvent(
  body: WompiEventBody,
  eventsSecret: string,
  headerChecksum?: string,
): boolean {
  const expected = eventChecksum(body, eventsSecret);
  const received = (body.signature?.checksum ?? headerChecksum ?? '').toLowerCase();
  if (!expected || !received || expected.length !== received.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
}
