import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  PremiumOrigin,
  PremiumSubscriptionStatus,
  SubscriptionProviderType,
  WompiPaymentStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { addMonths, getWompiPlans, WompiPlanKey } from './wompi-plans';
import { integritySignature } from './wompi-signature';
import { premiumLessonsFrom } from '../premium-access/premium-lessons';

const CHECKOUT_URL = 'https://checkout.wompi.co/p/';

// Lo mínimo que se usa de una transacción de Wompi (igual en el webhook y en
// GET /v1/transactions/:id).
export interface WompiTransaction {
  id: string;
  status: string;
  reference: string;
  amount_in_cents: number;
  currency: string;
  payment_method_type?: string;
}

const FINAL_STATUSES: Record<string, WompiPaymentStatus> = {
  APPROVED: WompiPaymentStatus.APPROVED,
  DECLINED: WompiPaymentStatus.DECLINED,
  VOIDED: WompiPaymentStatus.VOIDED,
  ERROR: WompiPaymentStatus.ERROR,
};

@Injectable()
export class WompiService {
  private readonly logger = new Logger(WompiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  // Wompi está activo solo con llave pública + secreto de integridad. Una
  // llave de pruebas (pub_test_) en producción no cobra de verdad, así que
  // ahí también se responde "muy pronto" (mismo criterio que con Paddle).
  isEnabled(): boolean {
    const publicKey = process.env.WOMPI_PUBLIC_KEY ?? '';
    if (!publicKey || !process.env.WOMPI_INTEGRITY_SECRET) return false;
    if (
      process.env.NODE_ENV === 'production' &&
      publicKey.startsWith('pub_test_') &&
      process.env.WOMPI_ALLOW_TEST_KEYS !== 'true'
    ) {
      return false;
    }
    return true;
  }

  private apiBaseUrl(): string {
    return (process.env.WOMPI_PUBLIC_KEY ?? '').startsWith('pub_prod_')
      ? 'https://production.wompi.co/v1'
      : 'https://sandbox.wompi.co/v1';
  }

  getPublicPlans() {
    const plans = getWompiPlans();
    return {
      enabled: this.isEnabled(),
      // La web dice la verdad según esté o no encendido el 70/50.
      lessonLimits: premiumLessonsFrom() !== null,
      currency: 'COP',
      plans: Object.values(plans).map((p) => ({
        key: p.key,
        amountCop: p.amountCop,
        months: p.months,
      })),
    };
  }

  async createProCheckout(
    userId: string,
    planKey: WompiPlanKey,
    customerEmail?: string,
  ) {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Los pagos estarán disponibles muy pronto.',
      );
    }
    const plan = getWompiPlans()[planKey];
    const amountInCents = plan.amountCop * 100;
    const currency = 'COP';

    const payment = await this.prisma.wompiPayment.create({
      data: { userId, plan: plan.key, amountInCents, currency },
    });

    const webUrl = (process.env.WEB_URL || 'https://codebuddies.tech').replace(
      /\/+$/,
      '',
    );
    const params = new URLSearchParams({
      'public-key': process.env.WOMPI_PUBLIC_KEY!,
      currency,
      'amount-in-cents': String(amountInCents),
      reference: payment.id,
      'signature:integrity': integritySignature(
        payment.id,
        amountInCents,
        currency,
        process.env.WOMPI_INTEGRITY_SECRET!,
      ),
    });
    // Wompi bloquea (403) una URL de regreso que no sea https, como
    // http://localhost; sin ella el alumno ve el resultado en Wompi.
    if (webUrl.startsWith('https://')) {
      params.set('redirect-url', `${webUrl}/welcome?compra=wompi`);
    }
    if (customerEmail) params.set('customer-data:email', customerEmail);

    return {
      reference: payment.id,
      checkoutUrl: `${CHECKOUT_URL}?${params.toString()}`,
    };
  }

  // Lo llama la página de regreso (?id=<transacción>). No se confía en nada
  // que mande el navegador: se le pregunta a Wompi por esa transacción y se
  // procesa igual que un webhook. Sirve si el webhook tarda o falla.
  async confirmFromRedirect(userId: string, transactionId: string) {
    if (!/^[\w-]{5,80}$/.test(transactionId)) {
      throw new BadRequestException('Transacción inválida');
    }
    const headers: Record<string, string> = {};
    if (process.env.WOMPI_PRIVATE_KEY) {
      headers.Authorization = `Bearer ${process.env.WOMPI_PRIVATE_KEY}`;
    }
    const res = await fetch(
      `${this.apiBaseUrl()}/transactions/${encodeURIComponent(transactionId)}`,
      { headers },
    );
    if (!res.ok) {
      throw new BadRequestException('No se encontró la transacción en Wompi');
    }
    const body = (await res.json()) as { data?: WompiTransaction };
    if (!body.data) {
      throw new BadRequestException('No se encontró la transacción en Wompi');
    }

    const payment = await this.prisma.wompiPayment.findUnique({
      where: { id: body.data.reference },
      select: { userId: true },
    });
    if (!payment || payment.userId !== userId) {
      throw new BadRequestException('Esta transacción no es tuya');
    }

    const status = await this.applyTransaction(body.data);
    return { status };
  }

  // Única puerta para dar Pro. Idempotente: si llega el webhook y además la
  // confirmación del navegador, Pro se da una sola vez (premiumGrantedAt se
  // marca en la misma transacción de base de datos con un updateMany
  // condicionado).
  async applyTransaction(tx: WompiTransaction): Promise<WompiPaymentStatus> {
    const payment = await this.prisma.wompiPayment.findUnique({
      where: { id: tx.reference },
    });
    if (!payment) {
      this.logger.warn(`Transacción de Wompi ${tx.id} con referencia desconocida ${tx.reference}`);
      return WompiPaymentStatus.ERROR;
    }

    const finalStatus = FINAL_STATUSES[tx.status];
    if (!finalStatus) return payment.status; // PENDING: todavía nada que hacer

    if (finalStatus !== WompiPaymentStatus.APPROVED) {
      // Anulado después de aprobado: se devolvió la plata, así que se cancela
      // el Pro que dio ese mismo pago (y solo ese).
      if (
        finalStatus === WompiPaymentStatus.VOIDED &&
        payment.status === WompiPaymentStatus.APPROVED &&
        payment.wompiTransactionId === tx.id
      ) {
        await this.prisma.$transaction(async (db) => {
          await db.wompiPayment.update({
            where: { id: payment.id },
            data: { status: WompiPaymentStatus.VOIDED },
          });
          await db.premiumSubscription.updateMany({
            where: { providerSubscriptionId: `wompi:${tx.id}` },
            data: { status: PremiumSubscriptionStatus.CANCELLED },
          });
        });
        return finalStatus;
      }
      if (payment.status === WompiPaymentStatus.PENDING) {
        await this.prisma.wompiPayment.update({
          where: { id: payment.id },
          data: {
            status: finalStatus,
            wompiTransactionId: tx.id,
            paymentMethodType: tx.payment_method_type ?? null,
          },
        });
      }
      return finalStatus;
    }

    // Aprobado: el monto y la moneda tienen que ser los que fijamos al crear
    // el checkout (la firma de integridad ya lo protege, esto es la segunda
    // llave).
    if (
      tx.amount_in_cents !== payment.amountInCents ||
      tx.currency !== payment.currency
    ) {
      this.logger.error(
        `Wompi ${tx.id}: monto ${tx.amount_in_cents} ${tx.currency} no coincide con ${payment.amountInCents} ${payment.currency}`,
      );
      await this.prisma.wompiPayment.update({
        where: { id: payment.id },
        data: { status: WompiPaymentStatus.ERROR, wompiTransactionId: tx.id },
      });
      return WompiPaymentStatus.ERROR;
    }

    const plan = getWompiPlans()[payment.plan as WompiPlanKey];
    if (!plan) {
      this.logger.error(`Wompi ${tx.id}: plan desconocido ${payment.plan}`);
      return WompiPaymentStatus.ERROR;
    }

    const granted = await this.prisma.$transaction(async (db) => {
      const claim = await db.wompiPayment.updateMany({
        where: { id: payment.id, premiumGrantedAt: null },
        data: {
          status: WompiPaymentStatus.APPROVED,
          wompiTransactionId: tx.id,
          paymentMethodType: tx.payment_method_type ?? null,
          premiumGrantedAt: new Date(),
        },
      });
      if (claim.count === 0) return false; // ya se había dado

      // Si ya tiene Pro, el tiempo nuevo empieza cuando se vence el actual.
      const current = await db.premiumSubscription.findFirst({
        where: {
          userId: payment.userId,
          status: PremiumSubscriptionStatus.ACTIVE,
          expiresAt: { gt: new Date() },
        },
        orderBy: { expiresAt: 'desc' },
      });
      const startsAt = current ? current.expiresAt : new Date();

      await db.premiumSubscription.create({
        data: {
          userId: payment.userId,
          provider: SubscriptionProviderType.WOMPI,
          providerSubscriptionId: `wompi:${tx.id}`,
          status: PremiumSubscriptionStatus.ACTIVE,
          origin: PremiumOrigin.PAYMENT,
          reason: `Wompi ${plan.key}`,
          startedAt: startsAt,
          expiresAt: addMonths(startsAt, plan.months),
        },
      });
      return true;
    });

    if (granted) {
      const user = await this.prisma.user.findUnique({
        where: { id: payment.userId },
        select: { id: true, email: true, username: true },
      });
      if (user) {
        this.emailService.sendPremiumActivatedEmail(user).catch((err) =>
          this.logger.error(
            `No se pudo enviar el correo de Pro activado a ${user.email}: ${err instanceof Error ? err.message : err}`,
          ),
        );
      }
    }
    return WompiPaymentStatus.APPROVED;
  }
}
