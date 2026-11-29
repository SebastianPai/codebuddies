-- Cupón vinculado a una campaña de correo (opcional).
ALTER TABLE "EmailCampaign" ADD COLUMN "promoCodeId" TEXT;

ALTER TABLE "EmailCampaign"
  ADD CONSTRAINT "EmailCampaign_promoCodeId_fkey"
  FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
