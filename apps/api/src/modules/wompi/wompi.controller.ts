import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsString, Length } from 'class-validator';
import type { Request } from 'express';
import { PaymentProviderType } from '@prisma/client';
import { JwtAuthGuard } from '../identity/guards/jwt.guard';
import type { AuthenticatedRequest } from '../../common/types/authenticated-request.type';
import { WebhookEventsService } from '../webhooks/webhook-events.service';
import { WompiService, WompiTransaction } from './wompi.service';
import type { WompiPlanKey } from './wompi-plans';
import { isValidEvent, WompiEventBody } from './wompi-signature';

class CreateWompiCheckoutDto {
  @IsIn(['pro_monthly', 'pro_yearly'])
  plan!: WompiPlanKey;
}

class ConfirmWompiDto {
  @IsString()
  @Length(5, 80)
  transactionId!: string;
}

@Controller('payments/wompi')
export class WompiController {
  constructor(private readonly wompi: WompiService) {}

  @Get('plans')
  getPlans() {
    return this.wompi.getPublicPlans();
  }

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  createCheckout(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateWompiCheckoutDto,
  ) {
    return this.wompi.createProCheckout(
      req.user.userId,
      dto.plan,
      req.user.email,
    );
  }

  @Post('confirm')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  confirm(@Req() req: AuthenticatedRequest, @Body() dto: ConfirmWompiDto) {
    return this.wompi.confirmFromRedirect(req.user.userId, dto.transactionId);
  }
}

@Controller('webhooks/wompi')
export class WompiWebhookController {
  constructor(
    private readonly wompi: WompiService,
    private readonly webhookEventsService: WebhookEventsService,
  ) {}

  // Sin guard de auth: la autenticación es el checksum con
  // WOMPI_EVENTS_SECRET. Un evento con firma inválida responde 401 y no se
  // registra.
  @Post()
  @HttpCode(200)
  async handle(
    @Req() req: Request,
    @Headers('x-event-checksum') headerChecksum: string | undefined,
  ) {
    const secret = process.env.WOMPI_EVENTS_SECRET;
    const body = (req.body ?? {}) as WompiEventBody;
    if (!secret || !isValidEvent(body, secret, headerChecksum)) {
      throw new UnauthorizedException('Firma de evento de Wompi inválida');
    }

    if (body.event !== 'transaction.updated') {
      return { received: true, ignored: true };
    }
    const tx = (body.data as { transaction?: WompiTransaction } | undefined)
      ?.transaction;
    if (!tx?.id || !tx.reference) {
      return { received: true, ignored: true };
    }

    // Queda registrado una vez por transacción y estado, pero un reintento SÍ
    // se vuelve a procesar: si el primer intento falló (por ejemplo, la base
    // caída), el reintento es lo que da Pro. applyTransaction es idempotente.
    const { webhookEventId } = await this.webhookEventsService.recordReceived({
      provider: PaymentProviderType.WOMPI,
      eventId: `${tx.id}:${tx.status}`,
      eventType: body.event,
      payload: JSON.parse(JSON.stringify(body)),
    });

    try {
      await this.wompi.applyTransaction(tx);
      await this.webhookEventsService.markProcessed(webhookEventId);
    } catch (error) {
      await this.webhookEventsService.markFailed(webhookEventId, error);
      throw error;
    }
    return { received: true };
  }
}
