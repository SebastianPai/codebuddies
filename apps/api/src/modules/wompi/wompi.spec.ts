import { createHash } from 'crypto';
import { addMonths, getWompiPlans } from './wompi-plans';
import { eventChecksum, integritySignature, isValidEvent } from './wompi-signature';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('firmas de Wompi', () => {
  it('firma de integridad = sha256(reference + monto + moneda + secreto)', () => {
    expect(integritySignature('ref-1', 1990000, 'COP', 'test_integrity_x')).toBe(
      sha('ref-11990000COPtest_integrity_x'),
    );
  });

  const event = {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: '1234-1610641025-49201',
        status: 'APPROVED',
        amount_in_cents: 4490000,
        reference: 'abc',
        currency: 'COP',
      },
    },
    signature: {
      properties: [
        'transaction.id',
        'transaction.status',
        'transaction.amount_in_cents',
      ],
      checksum: '',
    },
    timestamp: 1530291411,
  };

  it('checksum del evento sigue el orden de signature.properties', () => {
    expect(eventChecksum(event, 'sec')).toBe(
      sha('1234-1610641025-49201APPROVED44900001530291411sec'),
    );
  });

  it('acepta el checksum en mayúsculas (como lo manda Wompi) y rechaza uno alterado', () => {
    const good = sha('1234-1610641025-49201APPROVED44900001530291411sec').toUpperCase();
    expect(isValidEvent({ ...event, signature: { ...event.signature, checksum: good } }, 'sec')).toBe(true);
    expect(isValidEvent({ ...event, signature: { ...event.signature, checksum: good } }, 'otro')).toBe(false);
    const tampered = {
      ...event,
      data: { transaction: { ...event.data.transaction, amount_in_cents: 100 } },
      signature: { ...event.signature, checksum: good },
    };
    expect(isValidEvent(tampered, 'sec')).toBe(false);
  });

  it('usa el header X-Event-Checksum si el cuerpo no trae checksum', () => {
    const good = sha('1234-1610641025-49201APPROVED44900001530291411sec');
    const noBodyChecksum = { ...event, signature: { properties: event.signature.properties } };
    expect(isValidEvent(noBodyChecksum, 'sec', good)).toBe(true);
    expect(isValidEvent(noBodyChecksum, 'sec')).toBe(false);
  });
});

describe('planes de Wompi', () => {
  it('suma meses de calendario sin saltarse febrero', () => {
    expect(addMonths(new Date('2026-01-31T10:00:00Z'), 1).toISOString()).toBe('2026-02-28T10:00:00.000Z');
    expect(addMonths(new Date('2026-11-29T00:00:00Z'), 12).toISOString()).toBe('2027-11-29T00:00:00.000Z');
  });

  it('precios por defecto y precio inválido en env cae al default', () => {
    process.env.WOMPI_PRO_MONTHLY_COP = 'abc';
    const plans = getWompiPlans();
    expect(plans.pro_monthly.amountCop).toBe(19900);
    expect(plans.pro_yearly.months).toBe(12);
    delete process.env.WOMPI_PRO_MONTHLY_COP;
  });
});
