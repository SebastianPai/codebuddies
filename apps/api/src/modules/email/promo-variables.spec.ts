import { PromoRewardType } from '@prisma/client';
import { promoVariables } from './email-promo';

describe('promoVariables', () => {
  it('describe monedas, vencimiento y enlace con el código escrito', () => {
    const vars = promoVariables({
      code: 'HALLOWEEN2026',
      rewardType: PromoRewardType.COINS,
      rewardAmount: 200,
      expiresAt: new Date('2026-10-31T23:00:00-05:00'),
    });
    expect(vars.promoCode).toBe('HALLOWEEN2026');
    expect(vars.promoReward).toBe('200 monedas');
    expect(vars.promoExpires).toBe('Vence el 31 de octubre');
    expect(vars.promoUrl).toBe('https://codebuddies.tech/rewards?code=HALLOWEEN2026');
  });

  it('días de Pro en singular y plural, y sin vencimiento', () => {
    expect(promoVariables({ code: 'A', rewardType: PromoRewardType.PREMIUM_DAYS, rewardAmount: 1, expiresAt: null }).promoReward).toBe('1 día de Pro');
    const many = promoVariables({ code: 'A', rewardType: PromoRewardType.PREMIUM_DAYS, rewardAmount: 7, expiresAt: null });
    expect(many.promoReward).toBe('7 días de Pro');
    expect(many.promoExpires).toBe('Sin fecha de vencimiento');
  });
});

describe('isProgrammerDay', () => {
  const { isProgrammerDay } = jest.requireActual('./email-promo');
  it('es el día 256: 13 de septiembre, o 12 en año bisiesto (hora de Colombia)', () => {
    expect(isProgrammerDay(new Date('2027-09-13T09:00:00-05:00'))).toBe(true);
    expect(isProgrammerDay(new Date('2027-09-12T09:00:00-05:00'))).toBe(false);
    expect(isProgrammerDay(new Date('2028-09-12T09:00:00-05:00'))).toBe(true);
    expect(isProgrammerDay(new Date('2028-09-13T09:00:00-05:00'))).toBe(false);
  });
});
