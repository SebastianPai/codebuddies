import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EmailTemplateType, PromoRewardType, RewardSourceType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PromoCodesService } from '../promo-codes/promo-codes.service';
import { EmailService } from './email.service';
import { isProgrammerDay } from './email-promo';

// Regalo directo (no un código, no un descuento real de Paddle) que se
// acredita automáticamente el día del cumpleaños de cada usuario. Sin UI de
// admin a propósito -- si se necesita ajustar, se cambia acá.
// Todos los envíos automáticos van en hora de Colombia (el servidor está en
// UTC: sin esto, "las 9:00" llegaban a las 4:00 de la madrugada).
const TZ = { timeZone: 'America/Bogota' };

const BIRTHDAY_GIFT_COINS = 20;
// Cupón del Día del Programador: 32 = 2^5 (potencia de 2, como el 256).
const PROGRAMMER_DAY_COINS = 32;

const BIRTHDAY_GIFT_PREMIUM_DAYS = 7;

@Injectable()
export class EmailJobsService {
  private readonly logger = new Logger(EmailJobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly promoCodesService: PromoCodesService,
  ) {}

  // Campañas programadas desde /admin/email-campaigns: se revisan cada 5
  // minutos y salen cuando llega su hora.
  @Cron('*/5 * * * *')
  async sendScheduledCampaigns() {
    try {
      await this.emailService.sendDueScheduledCampaigns();
    } catch (error) {
      this.logger.warn(`Campañas programadas: ${String(error)}`);
    }
  }

  @Cron('0 9 * * *', TZ)
  async sendBirthdayEmails() {
    const today = new Date();
    const month = today.getUTCMonth() + 1;
    const day = today.getUTCDate();

    const candidates = await this.prisma.user.findMany({
      where: { birthDate: { not: null }, marketingEmailsEnabled: true },
      select: { id: true, email: true, username: true, birthDate: true },
    });

    const birthdayUsers = candidates.filter(
      (user) =>
        user.birthDate &&
        user.birthDate.getUTCMonth() + 1 === month &&
        user.birthDate.getUTCDate() === day,
    );

    if (birthdayUsers.length === 0) return;

    const alreadySent = await this.prisma.emailLog.findMany({
      where: {
        templateType: EmailTemplateType.BIRTHDAY,
        userId: { in: birthdayUsers.map((user) => user.id) },
        sentAt: { gte: this.daysAgo(300) },
      },
      select: { userId: true },
    });
    const alreadySentIds = new Set(alreadySent.map((log) => log.userId));

    let sent = 0;
    for (const user of birthdayUsers) {
      if (alreadySentIds.has(user.id)) continue;

      await this.prisma.$transaction(async (tx) => {
        await this.promoCodesService.grantDirect(
          tx,
          user.id,
          PromoRewardType.COINS,
          BIRTHDAY_GIFT_COINS,
          RewardSourceType.EVENT,
          'birthday',
          'Regalo de cumpleaños',
        );
        await this.promoCodesService.grantDirect(
          tx,
          user.id,
          PromoRewardType.PREMIUM_DAYS,
          BIRTHDAY_GIFT_PREMIUM_DAYS,
          RewardSourceType.EVENT,
          'birthday',
          'Regalo de cumpleaños',
        );
      });

      await this.emailService.sendBirthdayEmail(user, {
        coins: String(BIRTHDAY_GIFT_COINS),
        premiumDays: String(BIRTHDAY_GIFT_PREMIUM_DAYS),
      });
      sent += 1;
    }

    this.logger.log(
      `Correos de cumpleaños: ${sent} enviados de ${birthdayUsers.length} candidatos.`,
    );
  }

  // Bienvenida a la temporada: 1 de diciembre a las 12:00 (Colombia). Abre
  // el modo Navidad de los correos (ver email-brand.ts).
  @Cron('0 12 1 12 *', TZ)
  async sendChristmasWelcomeEmails() {
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.CHRISTMAS_WELCOME,
      `Bienvenida a la Navidad ${new Date().getFullYear()}`,
    );
  }

  // Noche de velitas: 7 de diciembre a las 18:00 (Colombia), cuando se
  // prenden las velas y los faroles.
  @Cron('0 18 7 12 *', TZ)
  async sendVelitasEmails() {
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.NOCHE_DE_VELITAS,
      `Noche de velitas ${new Date().getFullYear()}`,
    );
  }

  // Día del Programador: el día 256 del año (2^8, los valores que caben en
  // un byte), 13 de septiembre o 12 en año bisiesto, a las 9:00 (Colombia).
  // Va con cupón: si no hay un código DIA_PROGRAMADOR vigente, se crea uno
  // (32 monedas, vence en 7 días) y el correo lo trae listo para canjear.
  @Cron('0 9 12,13 9 *', TZ)
  async sendProgrammerDayEmails() {
    const now = new Date();
    if (!isProgrammerDay(now)) return;
    const year = Number(now.toLocaleDateString('en-CA', TZ).slice(0, 4));
    await this.ensureProgrammerDayPromo(year);
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.DIA_PROGRAMADOR,
      `Día del Programador ${year}`,
    );
  }

  private async ensureProgrammerDayPromo(year: number) {
    const existing = await this.prisma.promoCode.findFirst({
      where: {
        code: { startsWith: 'DIA_PROGRAMADOR', mode: 'insensitive' },
        active: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (existing) return existing;
    return this.prisma.promoCode.upsert({
      where: { code: `DIA_PROGRAMADOR${year}` },
      update: {},
      create: {
        code: `DIA_PROGRAMADOR${year}`,
        name: `Día del Programador ${year}`,
        description: 'Regalo automático del correo del Día del Programador.',
        rewardType: PromoRewardType.COINS,
        rewardAmount: PROGRAMMER_DAY_COINS,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  @Cron('0 9 25 12 *', TZ)
  async sendChristmasEmails() {
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.CHRISTMAS,
      `Navidad ${new Date().getFullYear()}`,
    );
  }

  @Cron('0 9 1 1 *', TZ)
  async sendNewYearEmails() {
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.NEW_YEAR,
      `Año Nuevo ${new Date().getFullYear()}`,
    );
  }

  // 6 días antes del 31/10 para que el cupón (creado a mano en
  // /admin/promo-codes y pegado en el body del template HALLOWEEN) llegue
  // con margen antes de vencer.
  @Cron('0 9 25 10 *', TZ)
  async sendHalloweenEmails() {
    await this.emailService.sendHolidayCampaign(
      EmailTemplateType.HALLOWEEN,
      `Halloween ${new Date().getFullYear()}`,
    );
  }

  private daysAgo(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
  }
}
