import { WompiService } from './wompi.service';

// Base simulada en memoria: lo justo para probar las reglas de applyTransaction.
function setup(activeUntil?: Date) {
  const payment: any = {
    id: 'ref',
    userId: 'u1',
    plan: 'pro_monthly',
    amountInCents: 1990000,
    currency: 'COP',
    status: 'PENDING',
    premiumGrantedAt: null,
  };
  const subs: any[] = [];
  const prisma: any = {
    wompiPayment: {
      findUnique: async ({ where }: any) =>
        where.id === payment.id ? { ...payment } : null,
      update: async ({ data }: any) => Object.assign(payment, data),
      updateMany: async ({ data }: any) => {
        if (payment.premiumGrantedAt) return { count: 0 };
        Object.assign(payment, data);
        return { count: 1 };
      },
    },
    premiumSubscription: {
      findFirst: async () => (activeUntil ? { expiresAt: activeUntil } : null),
      create: async ({ data }: any) => subs.push(data),
      updateMany: async ({ where, data }: any) =>
        subs
          .filter(
            (x) => x.providerSubscriptionId === where.providerSubscriptionId,
          )
          .forEach((x) => Object.assign(x, data)),
    },
    user: {
      findUnique: async () => ({ id: 'u1', email: 'a@b.c', username: 'a' }),
    },
    $transaction: async (fn: any) => fn(prisma),
  };
  const email: any = {
    sendPremiumActivatedEmail: jest.fn().mockResolvedValue(undefined),
  };
  return { service: new WompiService(prisma, email), payment, subs, email };
}

const tx = (over = {}) => ({
  id: 'tx-1',
  status: 'APPROVED',
  reference: 'ref',
  amount_in_cents: 1990000,
  currency: 'COP',
  ...over,
});

describe('WompiService.applyTransaction', () => {
  it('da Pro una sola vez aunque lleguen webhook y confirmación', async () => {
    const { service, subs, email } = setup();
    await service.applyTransaction(tx());
    await service.applyTransaction(tx());
    expect(subs).toHaveLength(1);
    expect(email.sendPremiumActivatedEmail).toHaveBeenCalledTimes(1);
  });

  it('no da Pro si el monto o la moneda no coinciden', async () => {
    for (const bad of [{ amount_in_cents: 100 }, { currency: 'USD' }]) {
      const { service, subs } = setup();
      expect(await service.applyTransaction(tx(bad))).toBe('ERROR');
      expect(subs).toHaveLength(0);
    }
  });

  it('no da Pro si está pendiente, rechazado o la referencia no existe', async () => {
    for (const o of [
      { status: 'PENDING' },
      { status: 'DECLINED' },
      { reference: 'otra' },
    ]) {
      const { service, subs } = setup();
      await service.applyTransaction(tx(o));
      expect(subs).toHaveLength(0);
    }
  });

  it('suma el tiempo al final si ya tiene Pro', async () => {
    const until = new Date('2030-01-31T00:00:00Z');
    const { service, subs } = setup(until);
    await service.applyTransaction(tx());
    expect(subs[0].startedAt).toEqual(until);
    expect(subs[0].expiresAt.toISOString()).toBe('2030-02-28T00:00:00.000Z');
  });

  it('un pago anulado después de aprobado cancela el Pro que dio, y no revive', async () => {
    const { service, payment, subs } = setup();
    await service.applyTransaction(tx());
    await service.applyTransaction(tx({ status: 'VOIDED' }));
    expect(payment.status).toBe('VOIDED');
    expect(subs[0].status).toBe('CANCELLED');
    await service.applyTransaction(tx());
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe('CANCELLED');
  });
});
