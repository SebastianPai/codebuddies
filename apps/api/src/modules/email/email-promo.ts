import { PromoCode, PromoRewardType } from '@prisma/client';

const SITE = 'https://codebuddies.tech';

// Variables del cupón vinculado a una campaña, listas para el correo.
export function promoVariables(
  promo: Pick<PromoCode, 'code' | 'rewardType' | 'rewardAmount' | 'expiresAt'>,
) {
  const reward =
    promo.rewardType === PromoRewardType.PREMIUM_DAYS
      ? `${promo.rewardAmount} ${promo.rewardAmount === 1 ? 'día' : 'días'} de Pro`
      : `${promo.rewardAmount} monedas`;
  const expires = promo.expiresAt
    ? `Vence el ${promo.expiresAt.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}`
    : 'Sin fecha de vencimiento';
  return {
    promoCode: promo.code,
    promoReward: reward,
    promoExpires: expires,
    promoUrl: `${SITE}/rewards?code=${encodeURIComponent(promo.code)}`,
  };
}
