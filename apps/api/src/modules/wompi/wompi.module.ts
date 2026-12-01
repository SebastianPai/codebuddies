import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { EmailModule } from '../email/email.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { WompiController, WompiWebhookController } from './wompi.controller';
import { WompiService } from './wompi.service';

// Pagos con Wompi (Colombia): Pro prepago en pesos. Ver wompi-plans.ts y
// docs/PAGOS-WOMPI.md.
@Module({
  imports: [PrismaModule, EmailModule, WebhooksModule],
  controllers: [WompiController, WompiWebhookController],
  providers: [WompiService],
  exports: [WompiService],
})
export class WompiModule {}
