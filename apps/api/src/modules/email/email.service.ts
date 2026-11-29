import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import {
  EmailAudienceType,
  EmailCampaignStatus,
  EmailLogStatus,
  EmailTemplate,
  EmailTemplateType,
  PromoRewardType,
  Role,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { MailerService } from '../mailer/mailer.service';
import { CreateEmailCampaignDto } from './dto/create-email-campaign.dto';
import { wrapBrandedEmailHtml } from './email-brand';
import { passwordResetEmail } from './password-reset-email';
import { EMAIL_PRESETS, isLegacySeedBody } from './email-presets';
import { promoVariables } from './email-promo';
import { UpdateMarketingPreferencesDto } from './dto/update-marketing-preferences.dto';
import { unsubscribeUrl } from './unsubscribe-token';
import { UpsertEmailTemplateDto } from './dto/upsert-email-template.dto';

type TransactionalRecipient = {
  id: string;
  email: string;
  username: string;
};

type AudienceFilters = {
  roleFilter?: Role | null;
  languageFilter?: string | null;
  countryFilter?: string | null;
};

const SEND_DELAY_MS = 550;
const SITE = 'https://codebuddies.tech';

// Un template "usa cupón" si menciona alguna variable del código promocional.
const usesPromo = (text: string) => /\{\{promo[A-Za-z]*\}\}/.test(text);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// RFC 8058: baja con un clic desde el propio cliente de correo (Gmail,
// Yahoo y Apple Mail muestran el botón "Cancelar suscripción").
function marketingHeaders(url: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${url}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  // Al arrancar: instala los textos recomendados donde no hay nada propio.
  async onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const result = await this.syncPresets(false);
      this.logger.log(
        `Templates de correo: ${result.created} creados, ${result.updated} actualizados, ` +
          `conservados con texto propio: ${result.kept.join(', ') || 'ninguno'}.`,
      );
    } catch (error) {
      this.logger.warn(`No se pudieron sincronizar los templates de correo: ${String(error)}`);
    }
  }

  // Crea los templates que faltan y reemplaza los que siguen con el texto
  // original del seed. Con overwrite (botón del admin) reemplaza todos.
  async syncPresets(overwrite: boolean) {
    const kept: string[] = [];
    let created = 0;
    let updated = 0;
    for (const preset of EMAIL_PRESETS) {
      const data = {
        name: preset.name,
        subject: preset.subject,
        body: preset.body,
        variables: preset.variables,
      };
      const existing = await this.prisma.emailTemplate.findUnique({
        where: { type_language: { type: preset.type, language: 'es' } },
      });
      if (!existing) {
        await this.prisma.emailTemplate.create({
          data: { ...data, type: preset.type, language: 'es', active: true },
        });
        created += 1;
      } else if (overwrite || isLegacySeedBody(existing.body)) {
        await this.prisma.emailTemplate.update({ where: { id: existing.id }, data });
        updated += 1;
      } else if (existing.body !== preset.body) {
        kept.push(preset.type);
      }
    }
    return { created, updated, kept };
  }

  listTemplates() {
    return this.prisma.emailTemplate.findMany({
      orderBy: [{ type: 'asc' }, { language: 'asc' }],
    });
  }

  upsertTemplate(dto: UpsertEmailTemplateDto) {
    return this.prisma.emailTemplate.upsert({
      where: { type_language: { type: dto.type, language: dto.language } },
      create: dto,
      update: dto,
    });
  }

  listCampaigns() {
    return this.prisma.emailCampaign.findMany({
      include: { template: true, promoCode: true, _count: { select: { logs: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCampaign(adminId: string, dto: CreateEmailCampaignDto) {
    const template = await this.prisma.emailTemplate.findUnique({ where: { id: dto.templateId } });
    if (!template) throw new NotFoundException('Template no encontrado');
    if (usesPromo(template.subject + template.body) && !dto.promoCodeId) {
      throw new BadRequestException(
        'Este correo lleva un cupón: elige el código promocional que va a recibir la gente.',
      );
    }
    return this.prisma.emailCampaign.create({
      data: {
        templateId: dto.templateId,
        name: dto.name,
        audience: dto.audience,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        status: dto.scheduledAt
          ? EmailCampaignStatus.SCHEDULED
          : EmailCampaignStatus.DRAFT,
        createdById: adminId,
        roleFilter: dto.role,
        languageFilter: dto.language,
        countryFilter: dto.country,
        promoCodeId: dto.promoCodeId ?? null,
      },
    });
  }

  async sendCampaign(campaignId: string) {
    const campaign = await this.prisma.emailCampaign.findUnique({
      where: { id: campaignId },
      include: { template: true, promoCode: true },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.status === EmailCampaignStatus.SENT) {
      throw new BadRequestException('Esta campaña ya se envió.');
    }

    // Nunca sale un correo con "{{promoCode}}" literal o con un cupón que ya
    // no sirve.
    let extra: Record<string, string> = {};
    if (usesPromo(campaign.template.subject + campaign.template.body)) {
      const promo = campaign.promoCode;
      if (!promo) {
        throw new BadRequestException('La campaña usa un cupón pero no tiene código promocional vinculado.');
      }
      if (!promo.active || (promo.expiresAt && promo.expiresAt <= new Date())) {
        throw new BadRequestException(`El código ${promo.code} está inactivo o vencido.`);
      }
      extra = promoVariables(promo);
    }

    const recipients = await this.resolveAudience(campaign.audience, {
      roleFilter: campaign.roleFilter,
      languageFilter: campaign.languageFilter,
      countryFilter: campaign.countryFilter,
    });

    this.dispatchCampaign(campaignId, campaign.template, recipients, extra).catch(
      (err) =>
        this.logger.error(
          `Error despachando campaña ${campaignId}: ${err instanceof Error ? err.message : err}`,
        ),
    );

    return { queued: recipients.length };
  }

  private async dispatchCampaign(
    campaignId: string,
    template: EmailTemplate,
    recipients: TransactionalRecipient[],
    extra: Record<string, string> = {},
  ) {
    for (const recipient of recipients) {
      const subject = this.renderTemplate(template.subject, recipient, extra);
      const unsubscribe = unsubscribeUrl(recipient.id);
      const result = await this.mailer.send({
        to: recipient.email,
        subject,
        html: wrapBrandedEmailHtml(
          subject,
          this.renderTemplate(template.body, recipient, extra),
          { unsubscribeUrl: unsubscribe },
        ),
        headers: marketingHeaders(unsubscribe),
      });

      await this.prisma.emailLog.create({
        data: {
          campaignId,
          userId: recipient.id,
          email: recipient.email,
          templateType: template.type,
          status: result.success ? EmailLogStatus.SENT : EmailLogStatus.FAILED,
          error: result.error,
          sentAt: result.success ? new Date() : null,
        },
      });

      await delay(SEND_DELAY_MS);
    }

    await this.prisma.emailCampaign.update({
      where: { id: campaignId },
      data: { status: EmailCampaignStatus.SENT, sentAt: new Date() },
    });
  }

  // Textos recomendados para /admin/email-templates (no se guardan solos).
  listPresets() {
    return EMAIL_PRESETS;
  }

  // Vista previa del correo tal como llega, con datos de ejemplo, para el
  // editor de templates. No envía nada.
  previewTemplate(subject: string, body: string, variables: Record<string, string> = {}) {
    const sample: TransactionalRecipient = {
      id: 'preview',
      username: 'Ana',
      email: 'ana@ejemplo.com',
    };
    const vars = {
      coins: '200',
      premiumDays: '7',
      courseTitle: 'Python con Buddy',
      certificateUrl: `${SITE}/courses`,
      ...promoVariables({
        code: 'CODIGO2026',
        rewardType: PromoRewardType.COINS,
        rewardAmount: 200,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      }),
      ...variables,
    };
    const renderedSubject = this.renderTemplate(subject, sample, vars);
    return {
      subject: renderedSubject,
      html: wrapBrandedEmailHtml(renderedSubject, this.renderTemplate(body, sample, vars)),
    };
  }

  async sendTestEmail(
    to: string,
    type?: EmailTemplateType,
    language = 'es',
    variables: Record<string, string> = {},
  ) {
    if (!type) {
      const subject = 'Correo de prueba — CodeBuddies';
      return this.mailer.send({
        to,
        subject,
        html: wrapBrandedEmailHtml(
          subject,
          '<p>Este es un correo de prueba enviado desde el panel de administración de CodeBuddies. Si lo estás viendo, el envío de correos está funcionando correctamente.</p>',
        ),
      });
    }

    const template = await this.prisma.emailTemplate.findFirst({
      where: { type, language, active: true },
    });
    if (!template) {
      return { success: false, error: `No hay template activo de tipo ${type} (${language})` };
    }

    const sampleUser: TransactionalRecipient = { id: 'preview', username: 'Usuario de prueba', email: to };
    const subject = this.renderTemplate(template.subject, sampleUser, variables);
    return this.mailer.send({
      to,
      subject,
      html: wrapBrandedEmailHtml(subject, this.renderTemplate(template.body, sampleUser, variables)),
    });
  }

  /**
   * Correo de marketing con contenido propio (no plantilla de la base):
   * solo a quien aceptó marketing, con enlace de baja. Lo usan los
   * recordatorios de "Primeros pasos". Devuelve si se envió.
   */
  async sendMarketingMessage(user: TransactionalRecipient, subject: string, bodyHtml: string) {
    const prefs = await this.prisma.user.findUnique({ where: { id: user.id }, select: { marketingEmailsEnabled: true } });
    if (!prefs?.marketingEmailsEnabled) return false;
    try {
      const unsubscribe = unsubscribeUrl(user.id);
      const result = await this.mailer.send({
        to: user.email,
        subject,
        html: wrapBrandedEmailHtml(subject, bodyHtml, { unsubscribeUrl: unsubscribe }),
        headers: marketingHeaders(unsubscribe),
      });
      await this.prisma.emailLog.create({
        data: {
          campaignId: null,
          userId: user.id,
          email: user.email,
          templateType: null,
          status: result.success ? EmailLogStatus.SENT : EmailLogStatus.FAILED,
          sentAt: result.success ? new Date() : null,
        },
      });
      return result.success;
    } catch (error) {
      this.logger.warn(`No se pudo enviar "${subject}" a ${user.email}: ${String(error)}`);
      return false;
    }
  }

  /**
   * Enlace para elegir una contraseña nueva. Texto fijo en el código (no
   * plantilla editable): si alguien borra la plantilla, nadie podría
   * recuperar su cuenta. Devuelve si se envió.
   */
  async sendPasswordResetEmail(user: TransactionalRecipient, resetUrl: string) {
    const { subject, innerHtml: body } = passwordResetEmail(user.username, resetUrl, 60);
    try {
      const result = await this.mailer.send({
        to: user.email,
        subject,
        html: wrapBrandedEmailHtml(subject, body),
      });
      await this.prisma.emailLog.create({
        data: {
          campaignId: null,
          userId: user.id,
          email: user.email,
          templateType: null,
          status: result.success ? EmailLogStatus.SENT : EmailLogStatus.FAILED,
          error: result.error,
          sentAt: result.success ? new Date() : null,
        },
      });
      return result.success;
    } catch (error) {
      this.logger.error(`No se pudo enviar la recuperación de contraseña a ${user.email}: ${String(error)}`);
      return false;
    }
  }

  async sendWelcomeEmail(user: TransactionalRecipient) {
    await this.sendTransactionalEmail(EmailTemplateType.WELCOME, user);
  }

  // Campañas programadas cuya hora ya llegó. Cada una se "reclama" con un
  // update condicionado para que dos instancias no la manden dos veces.
  async sendDueScheduledCampaigns() {
    const due = await this.prisma.emailCampaign.findMany({
      where: { status: EmailCampaignStatus.SCHEDULED, scheduledAt: { lte: new Date() } },
      select: { id: true, name: true },
    });
    for (const campaign of due) {
      const claimed = await this.prisma.emailCampaign.updateMany({
        where: { id: campaign.id, status: EmailCampaignStatus.SCHEDULED },
        data: { status: EmailCampaignStatus.DRAFT },
      });
      if (claimed.count === 0) continue;
      try {
        await this.sendCampaign(campaign.id);
      } catch (error) {
        // No se puede enviar (ej. cupón vencido): queda cancelada con aviso.
        await this.prisma.emailCampaign.update({
          where: { id: campaign.id },
          data: { status: EmailCampaignStatus.CANCELLED },
        });
        this.logger.warn(`Campaña programada "${campaign.name}" cancelada: ${String(error)}`);
      }
    }
    return due.length;
  }

  async sendBirthdayEmail(
    user: TransactionalRecipient,
    extraVariables: Record<string, string> = {},
  ) {
    // El saludo de cumpleaños solo va a quien aceptó marketing: lleva baja.
    await this.sendTransactionalEmail(EmailTemplateType.BIRTHDAY, user, 'es', extraVariables, {
      marketing: true,
    });
  }

  async sendPremiumActivatedEmail(user: TransactionalRecipient) {
    await this.sendTransactionalEmail(EmailTemplateType.PREMIUM_ACTIVATED, user);
  }

  async sendCertificateIssuedEmail(
    user: TransactionalRecipient,
    data: { courseTitle: string; certificateUrl: string },
  ) {
    await this.sendTransactionalEmail(EmailTemplateType.CERTIFICATE_ISSUED, user, 'es', data);
  }

  async sendCoinPurchaseEmail(
    user: TransactionalRecipient,
    extraVariables: Record<string, string> = {},
  ) {
    await this.sendTransactionalEmail(EmailTemplateType.COIN_PURCHASE, user, 'es', extraVariables);
  }

  async sendHolidayCampaign(
    type: EmailTemplateType,
    name: string,
    language = 'es',
  ) {
    const alreadyExists = await this.prisma.emailCampaign.findFirst({
      where: { name },
    });
    if (alreadyExists) {
      this.logger.log(`Campaña "${name}" ya existe, se omite.`);
      return;
    }

    const template = await this.prisma.emailTemplate.findFirst({
      where: { type, language, active: true },
    });
    if (!template) {
      this.logger.warn(
        `No hay template activo de tipo ${type} (${language}) para campaña automática "${name}".`,
      );
      return;
    }

    // Si el correo lleva cupón, usa el código vigente más nuevo que empiece
    // por el tipo (ej. HALLOWEEN2026). Sin código, no se manda nada.
    let promoCodeId: string | null = null;
    if (usesPromo(template.subject + template.body)) {
      const promo = await this.prisma.promoCode.findFirst({
        where: {
          code: { startsWith: type, mode: 'insensitive' },
          active: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (!promo) {
        this.logger.warn(
          `Campaña automática "${name}" sin enviar: crea en /admin/promo-codes un código que empiece por ${type}.`,
        );
        return;
      }
      promoCodeId = promo.id;
    }

    const campaign = await this.prisma.emailCampaign.create({
      data: {
        templateId: template.id,
        name,
        audience: EmailAudienceType.ALL_USERS,
        status: EmailCampaignStatus.DRAFT,
        createdById: null,
        promoCodeId,
      },
    });

    await this.sendCampaign(campaign.id);
  }

  private renderTemplate(
    text: string,
    user: TransactionalRecipient,
    extraVariables: Record<string, string> = {},
  ) {
    const variables: Record<string, string> = {
      username: user.username,
      email: user.email,
      ...extraVariables,
    };
    return Object.entries(variables).reduce(
      (acc, [key, value]) => acc.replaceAll(`{{${key}}}`, value),
      text,
    );
  }

  private async sendTransactionalEmail(
    type: EmailTemplateType,
    user: TransactionalRecipient,
    language = 'es',
    extraVariables: Record<string, string> = {},
    options: { marketing?: boolean } = {},
  ) {
    try {
      const template = await this.prisma.emailTemplate.findFirst({
        where: { type, language, active: true },
      });

      if (!template) {
        this.logger.warn(
          `No hay template activo de tipo ${type} (${language}); no se envía correo a ${user.email}.`,
        );
        return;
      }

      const subject = this.renderTemplate(template.subject, user, extraVariables);
      const unsubscribe = options.marketing ? unsubscribeUrl(user.id) : undefined;
      const result = await this.mailer.send({
        to: user.email,
        subject,
        html: wrapBrandedEmailHtml(
          subject,
          this.renderTemplate(template.body, user, extraVariables),
          { unsubscribeUrl: unsubscribe },
        ),
        headers: unsubscribe ? marketingHeaders(unsubscribe) : undefined,
      });

      await this.prisma.emailLog.create({
        data: {
          campaignId: null,
          userId: user.id,
          email: user.email,
          templateType: type,
          status: result.success ? EmailLogStatus.SENT : EmailLogStatus.FAILED,
          error: result.error,
          sentAt: result.success ? new Date() : null,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      this.logger.error(
        `Error procesando correo transaccional (${type}) para ${user.email}: ${message}`,
      );
    }
  }

  listLogs() {
    return this.prisma.emailLog.findMany({
      include: {
        campaign: true,
        user: { select: { username: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async unsubscribeMarketing(userId: string) {
    await this.prisma.user.updateMany({
      where: { id: userId },
      data: { marketingEmailsEnabled: false, marketingEmailOptedAt: new Date() },
    });
  }

  getPreferences(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { marketingEmailsEnabled: true, marketingEmailOptedAt: true },
    });
  }

  async updatePreferences(userId: string, dto: UpdateMarketingPreferencesDto) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          marketingEmailsEnabled: dto.receiveMarketingEmails,
          marketingEmailOptedAt: new Date(),
        },
        select: { marketingEmailsEnabled: true, marketingEmailOptedAt: true },
      });
      await tx.emailAuditLog.create({
        data: {
          userId,
          action: dto.receiveMarketingEmails
            ? 'MARKETING_OPT_IN'
            : 'MARKETING_OPT_OUT',
          metadata: { source: 'user_settings' },
        },
      });
      return user;
    });
  }

  private resolveAudience(
    audience: EmailAudienceType,
    filters: AudienceFilters = {},
  ) {
    const base: Record<string, unknown> = {
      marketingEmailsEnabled: true,
    };
    if (filters.roleFilter) base.role = filters.roleFilter;
    if (filters.languageFilter) {
      base.preferredLanguage = { code: filters.languageFilter };
    }
    if (filters.countryFilter) base.country = filters.countryFilter;

    const select = { id: true, email: true, username: true };

    switch (audience) {
      case EmailAudienceType.PREMIUM_USERS:
        return this.prisma.user.findMany({
          where: {
            ...base,
            premiumSubscriptions: {
              some: { status: 'ACTIVE', expiresAt: { gt: new Date() } },
            },
          },
          select,
        });
      case EmailAudienceType.FREE_USERS:
        return this.prisma.user.findMany({
          where: {
            ...base,
            premiumSubscriptions: { none: { status: 'ACTIVE' } },
          },
          select,
        });
      case EmailAudienceType.ACTIVE_USERS:
        return this.prisma.user.findMany({
          where: {
            ...base,
            activities: { some: { createdAt: { gte: this.daysAgo(30) } } },
          },
          select,
        });
      case EmailAudienceType.INACTIVE_USERS:
        return this.prisma.user.findMany({
          where: {
            ...base,
            activities: { none: { createdAt: { gte: this.daysAgo(30) } } },
          },
          select,
        });
      case EmailAudienceType.CERTIFICATE_HOLDERS:
        return this.prisma.user.findMany({
          where: { ...base, certificates: { some: {} } },
          select,
        });
      case EmailAudienceType.ALL_USERS:
      default:
        return this.prisma.user.findMany({
          where: base,
          select,
        });
    }
  }

  private daysAgo(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
  }
}
