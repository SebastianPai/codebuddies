import { Injectable, Optional } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from '../../cache/cache.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CoinBoostsService } from '../boosts/coin-boosts.service';

type LeaderboardMetric =
  | 'experience'
  | 'coins'
  | 'streak'
  | 'certificates'
  | 'coinsSpent'
  | 'weeklyXp';

type RankingEntry = {
  rank: number;
  userId: string;
  username: string;
  avatar: string | null;
  level: number;
  value: number;
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Las cuentas de administrador (pruebas, ajustes de XP/monedas) no compiten:
// en los tops públicos solo aparecen alumnos reales.
const NOT_ADMIN = { role: { not: Role.ADMIN } };

// HI12/PERF4: los top-10 (y las community-stats) son iguales para
// cualquier visitante — solo el "currentUserRank" varía por usuario, así
// que eso se calcula siempre fresco por fuera del cache. TTL corto porque
// XP/coins cambian todo el rato; no vale la pena invalidar por escritura
// en cada progress/exercise submit.
const BOARDS_CACHE_KEY = 'rankings:boards';
const COMMUNITY_STATS_CACHE_KEY = 'rankings:community-stats';
const WORLD_PULSE_CACHE_KEY = 'rankings:world-pulse';
const CACHE_TTL_SECONDS = 30;
// El pulso "hoy" se sirve más fresco que los tableros — es la sección de la
// home que más se supone que se sienta "viva" en tiempo real.
const WORLD_PULSE_CACHE_TTL_SECONDS = 15;

@Injectable()
export class RankingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    private readonly realtimeService: RealtimeService,
    @Optional() private readonly coinBoosts?: CoinBoostsService,
  ) {}

  async getRankings(currentUserId?: string) {
    const [topXp, topCoins, topStreaks, topCertificates, topCoinsSpent, topWeeklyXp] =
      await this.cacheService.getOrSet(
        BOARDS_CACHE_KEY,
        CACHE_TTL_SECONDS,
        () =>
          Promise.all([
            this.topUsersByField('experience'),
            this.topUsersByField('coins'),
            this.topUsersByField('streak'),
            this.topUsersByRelation('certificates'),
            this.topCoinsSpent(),
            this.topWeeklyXp(),
          ]),
      );

    return {
      // Mecenas (boost comunitario pagado y activo): la web resalta su nombre
      // en todos los tops mientras dura. Fresco, fuera del cache.
      sponsorIds: this.coinBoosts ? [...(await this.coinBoosts.activeSponsorIds())] : [],
      // XP ganado en los últimos 7 días: el top donde alguien nuevo puede
      // ganarle a quien lleva años jugando.
      topWeeklyXp: await this.withCurrentUserRank(topWeeklyXp, 'weeklyXp', currentUserId),
      topXp: await this.withCurrentUserRank(topXp, 'experience', currentUserId),
      topCoins: await this.withCurrentUserRank(
        topCoins,
        'coins',
        currentUserId,
      ),
      topStreaks: await this.withCurrentUserRank(
        topStreaks,
        'streak',
        currentUserId,
      ),
      topCertificates: await this.withCurrentUserRank(
        topCertificates,
        'certificates',
        currentUserId,
      ),
      topCoinsSpent: await this.withCurrentUserRank(
        topCoinsSpent,
        'coinsSpent',
        currentUserId,
      ),
    };
  }

  async getCommunityStats() {
    return this.cacheService.getOrSet(
      COMMUNITY_STATS_CACHE_KEY,
      CACHE_TTL_SECONDS,
      async () => {
        const [users, certificates, xp, topLearners, streakLeaders] =
          await Promise.all([
            this.prisma.user.count(),
            this.prisma.certificate.count(),
            this.prisma.user.aggregate({ _sum: { experience: true } }),
            this.topUsersByField('experience'),
            this.topUsersByField('streak'),
          ]);

        return {
          users,
          certificatesIssued: certificates,
          totalXpEarned: xp._sum.experience ?? 0,
          topLearners: topLearners.slice(0, 3),
          streakLeaders: streakLeaders.slice(0, 3),
        };
      },
    );
  }

  // Sección 10 del pedido de producto: "mundo vivo" — actividad real de
  // HOY, no acumulada histórica como community-stats. onlineNow se calcula
  // siempre fresco (es un Map en memoria, no vale la pena cachearlo); el
  // resto sale de las mismas tablas append-only que ya alimentan
  // rankings/dashboard admin (Completion, XPTransaction, CoinTransaction,
  // Certificate, UserMissionProgress) — cero datos inventados.
  async getWorldPulse() {
    const today = this.startOfTodayUtc();

    const counts = await this.cacheService.getOrSet(
      WORLD_PULSE_CACHE_KEY,
      WORLD_PULSE_CACHE_TTL_SECONDS,
      async () => {
        const [
          exercisesCompleted,
          missionsCompleted,
          certificatesEarned,
          coinsEarnedAgg,
          xpEarnedAgg,
          activeLearnersToday,
        ] = await Promise.all([
          this.prisma.completion.count({
            where: { exerciseId: { not: null }, createdAt: { gte: today } },
          }),
          // completedAt se fija una sola vez al completar y sobrevive el
          // paso a CLAIMED (ver gamification.service.ts) — filtrar solo por
          // fecha, no por status, para no perder las que ya se reclamaron.
          this.prisma.userMissionProgress.count({
            where: { completedAt: { gte: today } },
          }),
          this.prisma.certificate.count({
            where: { issuedAt: { gte: today } },
          }),
          this.prisma.coinTransaction.aggregate({
            _sum: { amount: true },
            where: { amount: { gt: 0 }, createdAt: { gte: today } },
          }),
          this.prisma.xPTransaction.aggregate({
            _sum: { amount: true },
            where: { amount: { gt: 0 }, createdAt: { gte: today } },
          }),
          this.prisma.user.count({
            where: {
              OR: [
                { activities: { some: { createdAt: { gte: today } } } },
                { completions: { some: { createdAt: { gte: today } } } },
              ],
            },
          }),
        ]);

        return {
          exercisesCompleted,
          missionsCompleted,
          certificatesEarned,
          coinsEarned: coinsEarnedAgg._sum.amount ?? 0,
          xpEarned: xpEarnedAgg._sum.amount ?? 0,
          activeLearnersToday,
        };
      },
    );

    return {
      onlineNow: this.realtimeService.getOnlineCount(),
      today: counts,
    };
  }

  private startOfTodayUtc() {
    const now = new Date();
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
  }

  private async topUsersByField(field: 'experience' | 'coins' | 'streak') {
    const users = await this.prisma.user.findMany({
      where: NOT_ADMIN,
      take: 10,
      orderBy: { [field]: 'desc' },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        level: true,
        experience: true,
        coins: true,
        streak: true,
      },
    });

    return users.map((user, index) => ({
      rank: index + 1,
      userId: user.id,
      username: user.username,
      avatar: user.avatarUrl,
      level: user.level,
      value: user[field],
    }));
  }

  private async topUsersByRelation(relation: 'certificates') {
    const users = await this.prisma.user.findMany({
      where: NOT_ADMIN,
      take: 10,
      orderBy: { [relation]: { _count: 'desc' } },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        level: true,
        _count: { select: { certificates: true } },
      },
    });

    return users.map((user, index) => ({
      rank: index + 1,
      userId: user.id,
      username: user.username,
      avatar: user.avatarUrl,
      level: user.level,
      value: user._count.certificates,
    }));
  }

  private async topCoinsSpent() {
    const grouped = await this.prisma.coinTransaction.groupBy({
      by: ['userId'],
      where: { amount: { lt: 0 }, user: NOT_ADMIN },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'asc' } },
      take: 10,
    });
    return this.entriesFromGroups(grouped.map((row) => ({ userId: row.userId, value: Math.abs(row._sum.amount ?? 0) })));
  }

  private async topWeeklyXp() {
    const grouped = await this.prisma.xPTransaction.groupBy({
      by: ['userId'],
      where: {
        amount: { gt: 0 },
        createdAt: { gte: new Date(Date.now() - WEEK_MS) },
        user: NOT_ADMIN,
      },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 10,
    });
    return this.entriesFromGroups(grouped.map((row) => ({ userId: row.userId, value: row._sum.amount ?? 0 })));
  }

  private async entriesFromGroups(rows: Array<{ userId: string; value: number }>): Promise<RankingEntry[]> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.map((row) => row.userId) } },
      select: { id: true, username: true, avatarUrl: true, level: true },
    });
    const usersById = new Map(users.map((user) => [user.id, user]));
    return rows.map((row, index) => {
      const user = usersById.get(row.userId);
      return {
        rank: index + 1,
        userId: row.userId,
        username: user?.username ?? 'Unknown',
        avatar: user?.avatarUrl ?? null,
        level: user?.level ?? 1,
        value: row.value,
      };
    });
  }

  private async withCurrentUserRank(
    entries: RankingEntry[],
    metric: LeaderboardMetric,
    currentUserId?: string,
  ) {
    if (!currentUserId) return { entries, currentUserRank: null };
    const isInTop = entries.some((entry) => entry.userId === currentUserId);
    if (isInTop) return { entries, currentUserRank: null };
    return {
      entries,
      currentUserRank: await this.getRankForUser(currentUserId, metric),
    };
  }

  private async getRankForUser(userId: string, metric: LeaderboardMetric) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        experience: true,
        coins: true,
        streak: true,
        _count: { select: { certificates: true } },
      },
    });
    if (!user) return null;

    if (metric === 'certificates') {
      // Antes contaba a todos los que tenían algún certificado: la posición
      // real es 1 + quienes tienen MÁS certificados que yo.
      const mine = user._count.certificates;
      const ahead = await this.prisma.certificate.groupBy({
        by: ['userId'],
        where: { user: NOT_ADMIN },
        _count: { _all: true },
        having: { userId: { _count: { gt: mine } } },
      });
      return ahead.length + 1;
    }
    if (metric === 'weeklyXp') {
      const since = new Date(Date.now() - WEEK_MS);
      const mine = await this.prisma.xPTransaction.aggregate({
        where: { userId, amount: { gt: 0 }, createdAt: { gte: since } },
        _sum: { amount: true },
      });
      const myXp = mine._sum.amount ?? 0;
      if (myXp <= 0) return null;
      const ahead = await this.prisma.xPTransaction.groupBy({
        by: ['userId'],
        where: { amount: { gt: 0 }, createdAt: { gte: since }, user: NOT_ADMIN },
        _sum: { amount: true },
        having: { amount: { _sum: { gt: myXp } } },
      });
      return ahead.length + 1;
    }
    if (metric === 'coinsSpent') return null;

    const field = metric;
    const value = user[field];
    return (
      (await this.prisma.user.count({ where: { [field]: { gt: value }, ...NOT_ADMIN } })) + 1
    );
  }
}
