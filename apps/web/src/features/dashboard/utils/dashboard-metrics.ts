import type { DashboardUser, ReferralOverview } from "../types/dashboard";

export function getDashboardMetrics(user: DashboardUser, referrals: ReferralOverview | null) {
  const xp = user.experience ?? 0;
  // Misma fórmula que el servidor (reward.service.ts::calculateLevel):
  // nivel = floor(sqrt(xp / 100)) + 1, así que el nivel N empieza en
  // 100·(N−1)² XP y el siguiente en 100·N². Antes se usaba (nivel+1)·500,
  // que daba "19.425/7.500 XP · te faltan 0" en el nivel 14.
  const level = Math.max(user.level ?? 1, Math.floor(Math.sqrt(xp / 100)) + 1);
  const levelStart = 100 * (level - 1) ** 2;
  const nextLevel = 100 * level ** 2;
  const validated = referrals?.stats.validated ?? 0;
  const referralTarget = Math.max(referrals?.nextReward?.threshold ?? validated, 1);
  const rank = referrals?.leaderboard?.currentRank?.currentRank ?? null;
  return { level, xp, levelStart, nextLevel, xpRemaining: Math.max(nextLevel - xp, 0), coins: user.coins ?? 0, streak: user.streak ?? 0, rank, referralTarget, referralMissing: Math.max(referralTarget - validated, 0) };
}
