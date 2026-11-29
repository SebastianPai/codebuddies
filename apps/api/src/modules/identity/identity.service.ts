import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ItemType, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { PremiumAccessService } from '../premium-access/premium-access.service';
import { GameGateway } from '../game/game.gateway';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { isDisposableEmail, isWeakPassword } from './auth-rules';
import { LEGAL_VERSION } from '../../config/legal';
import { JWT_SECRET } from '../../config/env';
import {
  SUPPORTED_CHAT_BUBBLE_THEMES,
  UpdateProfileDto,
} from './dto/update-profile.dto';
import { computeStreakUpdate } from '../../common/utils/streak.util';
import {
  CHAT_BUBBLE_EFFECT_PREFIX,
  FREE_NAME_EFFECTS,
  OWNABLE_NAME_EFFECTS,
  PREMIUM_NAME_EFFECTS,
} from '../../common/economy/effect-access';
import { attachReferralToRegistration } from '../referrals/referrals.registration';
import { GamificationService } from '../gamification/gamification.service';
import { EmailService } from '../email/email.service';

// Espejo de CHAT_BUBBLE_THEMES en apps/game/.../hud/nameplateStyles.ts — el
// DTO ya valida que sea un id conocido (@IsIn), esto solo decide cuáles de
// esos ids exigen una suscripción Premium activa.
const PREMIUM_CHAT_BUBBLE_THEMES = new Set([
  'gold',
  'violet',
  'electricBlue',
  'emerald',
  'rose',
  'sunset',
  'aurora',
  'neon',
  'galaxy',
  'fire',
  'holo',
  'pixel',
]);

// Un tema de burbuja también se puede comprar suelto: es un Item EFFECT cuyo
// effectKey es "bubble:<themeId>" (CHAT_BUBBLE_EFFECT_PREFIX, ver comentario
// de ItemType.EFFECT en el schema). Premium sigue desbloqueando todos.

type AuthUser = {
  id: string;
  username: string;
  email: string;
  role: Role;
  experience?: number;
  coins?: number;
  level?: number;
  streak?: number;
  bestStreak?: number;
  lastLoginAt?: Date | null;
  marketingEmailsEnabled?: boolean;
  uiLanguage?: string;
  pcTheme?: string;
  chatBubbleThemeId?: string | null;
  nameEffectId?: string | null;
  streakJustIncreased?: boolean;
};

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private gamificationService: GamificationService,
    private emailService: EmailService,
    private premiumAccessService: PremiumAccessService,
    private gameGateway: GameGateway,
  ) {}

  async register(dto: RegisterDto) {
    if (isDisposableEmail(dto.email)) {
      throw new BadRequestException(
        'No se permiten correos temporales. Usá tu correo personal.',
      );
    }
    if (isWeakPassword(dto.password, { username: dto.username, email: dto.email })) {
      throw new BadRequestException(
        'Esa contraseña es muy fácil de adivinar. Evitá tu usuario, tu correo o claves comunes.',
      );
    }
    // Las cuentas viejas pueden tener el correo con mayúsculas: evitar un
    // duplicado "Foo@x.com" / "foo@x.com".
    const emailTaken = await this.prisma.user.findFirst({
      where: { email: { equals: dto.email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (emailTaken) {
      throw new ConflictException('Ya existe una cuenta con ese correo.');
    }

    const hashed = await bcrypt.hash(dto.password, 10);

    let user;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const createdUser = await tx.user.create({
          data: {
            username: dto.username,
            email: dto.email,
            password: hashed,
            streak: 1,
            bestStreak: 1,
            lastLoginAt: now,
            legalAcceptedAt: now,
            legalVersion: LEGAL_VERSION,
            marketingEmailsEnabled: dto.marketingOptIn === true,
            marketingEmailOptedAt: now,
            signupSource: dto.signupSource ?? null,
          },
          select: this.authUserSelect(),
        });

        await attachReferralToRegistration(tx, {
          userId: createdUser.id,
          username: createdUser.username,
          referralCode: dto.referralCode,
        });

        return createdUser;
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        const target = (err.meta?.target ?? []) as string[];
        if (target.includes('email')) {
          throw new ConflictException('Ya existe una cuenta con ese correo.');
        }
        throw new ConflictException('Ese nombre de usuario ya está en uso.');
      }
      throw err;
    }

    await this.gamificationService.getMissionsForUser(user.id);

    this.emailService
      .sendWelcomeEmail({
        id: user.id,
        email: user.email,
        username: user.username,
      })
      .catch((err) =>
        this.logger.error('Error enviando correo de bienvenida', err),
      );

    return this.generateAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const loginSelect = {
      ...this.authUserSelect(),
      password: true,
      suspended: true,
      suspendedReason: true,
    };
    // El DTO ya normaliza a minúsculas; las cuentas creadas antes de eso
    // pueden tener mayúsculas guardadas, así que se cae a una búsqueda sin
    // distinguir mayúsculas.
    const user =
      (await this.prisma.user.findUnique({
        where: { email: dto.email },
        select: loginSelect,
      })) ??
      (await this.prisma.user.findFirst({
        where: { email: { equals: dto.email, mode: 'insensitive' } },
        select: loginSelect,
      }));

    if (!user) throw new UnauthorizedException('Credenciales invalidas');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Credenciales invalidas');

    // Chequeo después de validar la contraseña (no antes) para no revelarle
    // a alguien sin la contraseña correcta si la cuenta está suspendida.
    // Esto bloquea logins NUEVOS -- un token ya emitido sigue siendo válido
    // hasta que expira, ver el comentario en el schema sobre `suspended`.
    if (user.suspended) {
      throw new UnauthorizedException(
        user.suspendedReason
          ? `Cuenta suspendida: ${user.suspendedReason}`
          : 'Cuenta suspendida',
      );
    }

    const { user: loginUser, streakJustIncreased } =
      await this.applyDailyLoginStreak(user.id);

    await this.gamificationService.getMissionsForUser(loginUser.id);

    const userSafe = {
      id: loginUser.id,
      username: loginUser.username,
      email: loginUser.email,
      role: loginUser.role,
      experience: loginUser.experience,
      coins: loginUser.coins,
      level: loginUser.level,
      streak: loginUser.streak,
      bestStreak: loginUser.bestStreak,
      lastLoginAt: loginUser.lastLoginAt,
      marketingEmailsEnabled: loginUser.marketingEmailsEnabled,
      uiLanguage: loginUser.uiLanguage,
      pcTheme: loginUser.pcTheme,
      chatBubbleThemeId: loginUser.chatBubbleThemeId,
      nameEffectId: loginUser.nameEffectId,
      streakJustIncreased,
    };
    return this.generateAuthResponse(userSafe);
  }

  // Delegar en PremiumAccessService.hasPremiumAccess() -- única fuente de
  // verdad de acceso premium en toda la app, ver ese servicio. Antes esto
  // duplicaba la misma query acá.
  hasPremium(userId: string): Promise<boolean> {
    return this.premiumAccessService.hasPremiumAccess(userId);
  }

  // Une los tres tiers (free / premium / ownable) más el bypass de ADMIN en
  // una sola lista de ids que este usuario puede usar hoy como Name Effect
  // -- fuente de verdad para el gate de updateProfile y para lo que
  // getProfile expone al frontend (así el picker no repite esta lógica).
  async getUnlockedEffectIds(
    userId: string,
    known?: { role: Role; isPremium: boolean },
  ): Promise<string[]> {
    const role =
      known?.role ??
      (
        await this.prisma.user.findUnique({
          where: { id: userId },
          select: { role: true },
        })
      )?.role;

    if (role === Role.ADMIN) {
      return [
        ...FREE_NAME_EFFECTS,
        ...PREMIUM_NAME_EFFECTS,
        ...OWNABLE_NAME_EFFECTS,
      ];
    }

    const unlocked = new Set<string>(FREE_NAME_EFFECTS);

    const [isPremium, ownedEffectItems] = await Promise.all([
      known ? known.isPremium : this.hasPremium(userId),
      this.prisma.userItem.findMany({
        where: { userId, item: { type: ItemType.EFFECT } },
        select: { item: { select: { effectKey: true } } },
      }),
    ]);

    if (isPremium) {
      for (const id of PREMIUM_NAME_EFFECTS) unlocked.add(id);
    }
    for (const userItem of ownedEffectItems) {
      const key = userItem.item.effectKey;
      // Los items de burbuja comparten tipo EFFECT pero no son efectos de nombre.
      if (key && !key.startsWith(CHAT_BUBBLE_EFFECT_PREFIX)) unlocked.add(key);
    }

    return Array.from(unlocked);
  }

  async getUnlockedChatBubbleThemeIds(
    userId: string,
    known?: { role: Role; isPremium: boolean },
  ): Promise<string[]> {
    const free = SUPPORTED_CHAT_BUBBLE_THEMES.filter(
      (id) => !PREMIUM_CHAT_BUBBLE_THEMES.has(id),
    );

    const role =
      known?.role ??
      (
        await this.prisma.user.findUnique({
          where: { id: userId },
          select: { role: true },
        })
      )?.role;
    if (role === Role.ADMIN) return [...SUPPORTED_CHAT_BUBBLE_THEMES];

    const [isPremium, ownedBubbleItems] = await Promise.all([
      known ? known.isPremium : this.hasPremium(userId),
      this.prisma.userItem.findMany({
        where: {
          userId,
          item: {
            type: ItemType.EFFECT,
            effectKey: { startsWith: CHAT_BUBBLE_EFFECT_PREFIX },
          },
        },
        select: { item: { select: { effectKey: true } } },
      }),
    ]);

    if (isPremium) return [...SUPPORTED_CHAT_BUBBLE_THEMES];

    const unlocked = new Set<string>(free);
    for (const userItem of ownedBubbleItems) {
      const themeId = userItem.item.effectKey?.slice(CHAT_BUBBLE_EFFECT_PREFIX.length);
      if (themeId && (SUPPORTED_CHAT_BUBBLE_THEMES as readonly string[]).includes(themeId)) {
        unlocked.add(themeId);
      }
    }
    return Array.from(unlocked);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    // El DTO ya validó que sea un id conocido (@IsIn) — acá solo falta
    // confirmar que, si es un tema Premium, el usuario realmente lo tenga.
    if (
      dto.chatBubbleThemeId &&
      PREMIUM_CHAT_BUBBLE_THEMES.has(dto.chatBubbleThemeId)
    ) {
      const unlocked = await this.getUnlockedChatBubbleThemeIds(userId);
      if (!unlocked.includes(dto.chatBubbleThemeId)) {
        throw new ForbiddenException(
          'Este tema de chat requiere Premium o comprarlo en la tienda',
        );
      }
    }

    if (dto.nameEffectId) {
      const unlocked = await this.getUnlockedEffectIds(userId);
      if (!unlocked.includes(dto.nameEffectId)) {
        throw new ForbiddenException(
          'No tienes este efecto de nombre desbloqueado',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        country: dto.country,
        uiLanguage: dto.uiLanguage,
        pcTheme: dto.pcTheme,
        chatBubbleThemeId: dto.chatBubbleThemeId,
        nameEffectId: dto.nameEffectId,
      },
      select: {
        birthDate: true,
        country: true,
        uiLanguage: true,
        pcTheme: true,
        chatBubbleThemeId: true,
        nameEffectId: true,
      },
    });

    // Solo si este PATCH realmente tocó nameEffectId (no en cada cambio de
    // perfil) y solo DESPUÉS de que la DB confirmó el update. Sincroniza el
    // nameplate en tiempo real dentro de la sala actual del jugador (si está
    // conectado por WS) — ver PlayerHandler#broadcastNameEffectUpdate. Si no
    // tiene una sesión de juego activa ahora mismo, no hay nada que
    // sincronizar: el próximo join ya trae el valor nuevo desde la DB.
    if (dto.nameEffectId !== undefined) {
      this.gameGateway.broadcastNameEffectUpdate(userId, updated.nameEffectId);
    }

    return updated;
  }

  async updateUsername(userId: string, username: string) {
    const trimmed = username.trim();

    const existing = await this.prisma.user.findUnique({
      where: { username: trimmed },
      select: { id: true },
    });

    if (existing && existing.id !== userId) {
      throw new ConflictException('Ese nombre de usuario ya está en uso.');
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { username: trimmed },
        select: { username: true },
      });
    } catch (err: any) {
      // Red de seguridad ante una carrera entre el chequeo de arriba y el
      // update (dos personas cambiando al mismo nombre casi al mismo tiempo).
      if (err?.code === 'P2002') {
        throw new ConflictException('Ese nombre de usuario ya está en uso.');
      }
      throw err;
    }
  }

  // Última vez que se refrescó el progreso de misiones por usuario (ver
  // getProfile). En memoria a propósito: es solo un freno de frecuencia.
  private readonly missionRefreshAt = new Map<string, number>();

  // /identity/me se llama en cada carga de página: refrescar TODAS las
  // misiones acá (una tanda de consultas y escrituras por misión) era el
  // endpoint más caro de la app. Ahora corre en segundo plano y como mucho
  // una vez cada 10 minutos por usuario; la página de misiones igual lo
  // recalcula al abrirse.
  private refreshMissionsInBackground(userId: string) {
    const now = Date.now();
    const last = this.missionRefreshAt.get(userId) ?? 0;
    if (now - last < 10 * 60 * 1000) return;
    this.missionRefreshAt.set(userId, now);
    if (this.missionRefreshAt.size > 10_000) {
      for (const [id, at] of this.missionRefreshAt) {
        if (now - at > 10 * 60 * 1000) this.missionRefreshAt.delete(id);
      }
    }
    void this.gamificationService.getMissionsForUser(userId).catch((error) => {
      this.logger.warn(`No se pudo refrescar misiones de ${userId}: ${String(error)}`);
    });
  }

  // Aceptación de la versión vigente de los documentos legales por parte de
  // cuentas creadas antes (o de un cambio posterior). Queda registrada con
  // fecha como prueba de la autorización.
  // --- Recuperar contraseña -------------------------------------------------
  // Sin tabla nueva: el token es un JWT firmado con JWT_SECRET + el hash
  // actual de la contraseña. Al cambiarla el hash cambia y el enlace deja de
  // servir (un solo uso); además vence en 1 hora.
  private resetSecret(passwordHash: string) {
    return `${JWT_SECRET}:pwreset:${passwordHash}`;
  }

  /**
   * Siempre responde lo mismo, exista o no la cuenta, para no revelar qué
   * correos están registrados.
   */
  async requestPasswordReset(email: string) {
    const select = { id: true, email: true, username: true, password: true, suspended: true, isSystemAccount: true };
    const user =
      (await this.prisma.user.findUnique({ where: { email }, select })) ??
      (await this.prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select,
      }));

    if (user && !user.suspended && !user.isSystemAccount) {
      const token = this.jwtService.sign(
        { sub: user.id, purpose: 'pwreset' },
        { secret: this.resetSecret(user.password), expiresIn: '1h' },
      );
      const webUrl = (process.env.WEB_URL || 'https://codebuddies.tech').replace(/\/+$/, '');
      // Sin await: la respuesta tarda lo mismo exista o no la cuenta.
      void this.emailService
        .sendPasswordResetEmail(user, `${webUrl}/reset-password?token=${encodeURIComponent(token)}`)
        .then((sent) => {
          if (!sent) this.logger.warn(`Recuperación de contraseña no enviada (usuario ${user.id}).`);
        });
    }

    return { ok: true };
  }

  async resetPassword(token: string, newPassword: string) {
    const invalid = () =>
      new BadRequestException('El enlace no es válido o ya venció. Pide uno nuevo.');

    const decoded = this.jwtService.decode(token) as { sub?: string; purpose?: string } | null;
    if (!decoded?.sub || decoded.purpose !== 'pwreset') throw invalid();

    const user = await this.prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, username: true, email: true, password: true, suspended: true },
    });
    if (!user || user.suspended) throw invalid();

    try {
      this.jwtService.verify(token, { secret: this.resetSecret(user.password) });
    } catch {
      throw invalid();
    }

    if (isWeakPassword(newPassword, { username: user.username, email: user.email })) {
      throw new BadRequestException(
        'Esa contraseña es muy fácil de adivinar. Evita tu usuario, tu correo o claves comunes.',
      );
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    // Condicionado al hash viejo: si dos pestañas usan el mismo enlace a la
    // vez, solo la primera cambia la contraseña.
    const { count } = await this.prisma.user.updateMany({
      where: { id: user.id, password: user.password },
      data: { password: hashed },
    });
    if (count === 0) throw invalid();

    return { ok: true };
  }

  async acceptLegal(userId: string) {
    const now = new Date();
    await this.prisma.user.update({
      where: { id: userId },
      data: { legalAcceptedAt: now, legalVersion: LEGAL_VERSION },
    });
    return { legalAcceptedAt: now, legalVersion: LEGAL_VERSION };
  }

  async getProfile(userId: string) {
    const { streakJustIncreased } = await this.applyDailyLoginStreak(userId);
    this.refreshMissionsInBackground(userId);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...this.authUserSelect(),
        birthDate: true,
        country: true,
        legalAcceptedAt: true,
        legalVersion: true,
        _count: {
          select: {
            completions: true,
            certificates: true,
            enrollments: true,
          },
        },
      },
    });

    if (!user) throw new UnauthorizedException('Usuario no encontrado');

    const isPremium = await this.hasPremium(userId);
    const known = { role: user.role, isPremium };
    const [unlockedEffectIds, unlockedChatBubbleThemeIds] = await Promise.all([
      this.getUnlockedEffectIds(userId, known),
      this.getUnlockedChatBubbleThemeIds(userId, known),
    ]);

    return {
      id: user.id,
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      experience: user.experience,
      coins: user.coins,
      level: user.level,
      streak: user.streak,
      bestStreak: user.bestStreak,
      lastLoginAt: user.lastLoginAt,
      marketingEmailsEnabled: user.marketingEmailsEnabled,
      uiLanguage: user.uiLanguage,
      pcTheme: user.pcTheme,
      chatBubbleThemeId: user.chatBubbleThemeId,
      nameEffectId: user.nameEffectId,
      unlockedEffectIds,
      unlockedChatBubbleThemeIds,
      isPremium,
      birthDate: user.birthDate,
      country: user.country,
      legalAcceptedAt: user.legalAcceptedAt,
      legalVersion: user.legalVersion,
      legalCurrentVersion: LEGAL_VERSION,
      completions: user._count.completions,
      certificates: user._count.certificates,
      enrollments: user._count.enrollments,
      streakJustIncreased,
    };
  }

  private authUserSelect() {
    return {
      id: true,
      username: true,
      email: true,
      role: true,
      experience: true,
      coins: true,
      level: true,
      streak: true,
      bestStreak: true,
      lastLoginAt: true,
      marketingEmailsEnabled: true,
      uiLanguage: true,
      pcTheme: true,
      chatBubbleThemeId: true,
      nameEffectId: true,
    } as const;
  }

  private async applyDailyLoginStreak(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...this.authUserSelect(),
        lastLearningActivityAt: true,
      },
    });

    if (!user) throw new UnauthorizedException('Usuario no encontrado');

    const now = new Date();
    // La racha se comparte con progress.service.ts (completar una lección o
    // ejercicio también cuenta): un mismo campo (lastLearningActivityAt) y
    // una misma definición de "día" (UTC) para ambos triggers, para que
    // loguearse y luego completar un ejercicio el mismo día no la resetee.
    const update = computeStreakUpdate({
      streak: user.streak,
      bestStreak: user.bestStreak ?? 0,
      lastActivityAt: user.lastLearningActivityAt,
    });

    if (!update) {
      // Ya se contó actividad hoy. lastLoginAt es informativo: no hace
      // falta escribirlo en cada /me (se llama en cada carga de página),
      // alcanza con refrescarlo cada 5 minutos.
      const { lastLearningActivityAt: _ignored, ...current } = user;
      if (
        user.lastLoginAt &&
        now.getTime() - new Date(user.lastLoginAt).getTime() < 5 * 60 * 1000
      ) {
        return { user: current, streakJustIncreased: false };
      }
      const unchanged = await this.prisma.user.update({
        where: { id: userId },
        data: { lastLoginAt: now },
        select: this.authUserSelect(),
      });
      return { user: unchanged, streakJustIncreased: false };
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        streak: update.streak,
        bestStreak: update.bestStreak,
        lastLearningActivityAt: update.lastActivityAt,
        lastLoginAt: now,
      },
      select: this.authUserSelect(),
    });
    // Solo avisamos cuando la racha realmente se extiende (continued) --
    // nunca en un reinicio a 1 tras perder un día, eso no es algo para
    // celebrar. Ver StreakUpdate.continued.
    return { user: updated, streakJustIncreased: update.continued };
  }

  private generateAuthResponse(user: AuthUser) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      username: user.username,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        userId: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        experience: user.experience ?? 0,
        coins: user.coins ?? 0,
        level: user.level ?? 1,
        streak: user.streak ?? 0,
        bestStreak: user.bestStreak ?? 0,
        lastLoginAt: user.lastLoginAt ?? null,
        marketingEmailsEnabled: user.marketingEmailsEnabled ?? true,
        streakJustIncreased: user.streakJustIncreased ?? false,
      },
    };
  }
}
