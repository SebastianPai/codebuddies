-- Pagos con Wompi (Colombia): Pro prepago en COP.
ALTER TYPE "PaymentProviderType" ADD VALUE IF NOT EXISTS 'WOMPI';
ALTER TYPE "SubscriptionProviderType" ADD VALUE IF NOT EXISTS 'WOMPI';

CREATE TYPE "WompiPaymentStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR');

CREATE TABLE "WompiPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "amountInCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'COP',
    "status" "WompiPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "wompiTransactionId" TEXT,
    "paymentMethodType" TEXT,
    "premiumGrantedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WompiPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WompiPayment_wompiTransactionId_key" ON "WompiPayment"("wompiTransactionId");
CREATE INDEX "WompiPayment_userId_createdAt_idx" ON "WompiPayment"("userId", "createdAt");
