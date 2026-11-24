"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "../../../i18n/useTranslation";
import { api, type ApiException } from "../../../shared/api";
import { useAuth } from "../../../../hooks/useAuth";
import {
  getCertificateProduct,
  getCoinPacks,
  getSubscriptionPlan,
} from "@/config/paddle-catalog";
import { usePaddle } from "../lib/usePaddle";
import { usePricePreview } from "../lib/usePricePreview";
import { ProPricingCard } from "./ProPricingCard";
import { CertificateCard } from "./CertificateCard";
import { CoinPackCard } from "./CoinPackCard";
import { BoostsSection } from "@/features/boosts/BoostsSection";

type BillingInterval = "monthly" | "yearly";

interface PremiumCheckoutResponse {
  providerSubscriptionId: string;
  checkoutUrl: string;
}

interface ActivePremiumSubscription {
  id: string;
  status: string;
  expiresAt: string;
}

interface CoinCheckoutResponse {
  purchase: { id: string };
  checkout: { providerPaymentId: string; checkoutUrl: string };
}

// Producción con Paddle en sandbox = todavía no se cobra de verdad: se avisa
// en vez de abrir un checkout que la API va a rechazar (ver
// PaddleClientService.createTransaction).
const PAYMENTS_SOON =
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT !== "production";

const OVERLAY_CHECKOUT_SETTINGS = {
  displayMode: "overlay" as const,
  variant: "one-page" as const,
};

export function PricingPageClient({ countryCode }: { countryCode?: string }) {
  const t = useTranslation();
  const router = useRouter();
  // El email para el prefill de Paddle Checkout viaja server-side (el
  // backend ya conoce req.user.email al crear la transacción), no hace
  // falta leerlo acá.
  const { isAuthenticated } = useAuth();
  const { paddle, error: paddleError } = usePaddle();

  const [billingInterval, setBillingInterval] = useState<BillingInterval>("yearly");
  const [checkingOutKey, setCheckingOutKey] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [activeSubscription, setActiveSubscription] = useState<ActivePremiumSubscription | null>(null);

  // Chequeo real antes de mostrar el botón de suscripción -- sin esto nada
  // le avisaba a un usuario ya Premium que iba a pagar de nuevo (ver
  // SubscriptionsService.createPremiumCheckout, que ahora también lo
  // rechaza server-side; esto es la UX para no llegar ni a intentarlo).
  useEffect(() => {
    if (!isAuthenticated) {
      setActiveSubscription(null);
      return;
    }
    api
      .get<ActivePremiumSubscription | null>("/subscriptions/premium/me")
      .then(setActiveSubscription)
      .catch(() => setActiveSubscription(null));
  }, [isAuthenticated]);

  // Catálogo (price ids) -- se computa una sola vez, no depende de estado.
  const subscriptionPlan = useMemo(() => getSubscriptionPlan(), []);
  const certificateProduct = useMemo(() => getCertificateProduct(), []);
  const coinPacks = useMemo(() => getCoinPacks(), []);

  const allPriceIds = useMemo(
    () => [
      subscriptionPlan.monthlyPriceId,
      subscriptionPlan.yearlyPriceId,
      certificateProduct.priceId,
      ...coinPacks.map((pack) => pack.priceId),
    ],
    [subscriptionPlan, certificateProduct, coinPacks],
  );

  const { pricesByPriceId, status: priceStatus } = usePricePreview({
    paddle,
    priceIds: allPriceIds,
    countryCode,
  });

  function requireAuthOrRedirect(): boolean {
    if (PAYMENTS_SOON) {
      setCheckoutError(t("pricing.paymentsSoon"));
      return false;
    }
    if (isAuthenticated) return true;
    router.push("/login?redirect=/pricing");
    return false;
  }

  // Un 4xx del servidor trae un motivo pensado para el usuario (por ejemplo
  // "ya tienes Premium activo"); un 5xx o un fallo de red no, y ahí se
  // muestra el mensaje genérico.
  function describeCheckoutError(err: unknown): string {
    const status = (err as ApiException | undefined)?.status;
    const message = (err as ApiException | undefined)?.message;
    if (status === 503) return t("pricing.paymentsSoon");
    if (status && status >= 400 && status < 500 && status !== 401 && message) {
      return message;
    }
    return t("pricing.checkoutError");
  }

  function openOverlayCheckout(transactionId: string, successPath: string) {
    if (!paddle) {
      setCheckoutError(t("pricing.checkoutError"));
      return;
    }
    paddle.Checkout.open({
      transactionId,
      settings: {
        ...OVERLAY_CHECKOUT_SETTINGS,
        successUrl: `${window.location.origin}${successPath}`,
      },
    });
  }

  async function handleProCheckout() {
    if (!requireAuthOrRedirect()) return;
    if (activeSubscription) return; // ya premium -- el botón no debería ni estar habilitado
    setCheckoutError(null);
    setCheckingOutKey("pro");
    try {
      const res = await api.post<PremiumCheckoutResponse>("/subscriptions/premium/checkout", {
        billingInterval,
      });
      openOverlayCheckout(res.providerSubscriptionId, "/welcome?compra=ok");
    } catch (err) {
      setCheckoutError(describeCheckoutError(err));
    } finally {
      setCheckingOutKey(null);
    }
  }

  async function handleCoinCheckout(packageKey: string) {
    if (!requireAuthOrRedirect()) return;
    setCheckoutError(null);
    setCheckingOutKey(packageKey);
    try {
      const res = await api.post<CoinCheckoutResponse>("/coins/purchases", { packageKey });
      openOverlayCheckout(res.checkout.providerPaymentId, "/shop?compra=ok");
    } catch (err) {
      setCheckoutError(describeCheckoutError(err));
    } finally {
      setCheckingOutKey(null);
    }
  }

  async function handleBoostCheckout(packageKey: string) {
    if (!requireAuthOrRedirect()) return;
    setCheckoutError(null);
    setCheckingOutKey(packageKey);
    try {
      const res = await api.post<{ checkout: { providerPaymentId: string } }>("/boosts/purchase", { packageKey });
      openOverlayCheckout(res.checkout.providerPaymentId, "/pricing#boosts");
    } catch (err) {
      setCheckoutError(describeCheckoutError(err));
    } finally {
      setCheckingOutKey(null);
    }
  }

  function handleCertificateCta() {
    router.push("/certificates");
  }

  return (
    <div className="py-12">
      <section className="text-center">
        <h1 className="text-5xl font-black text-[rgb(var(--text))]">{t("pricing.title")}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-[rgb(var(--secondary-text))]">{t("pricing.subtitle")}</p>
      </section>

      {paddleError && (
        <p className="mx-auto mt-6 max-w-2xl rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-center text-sm text-red-400">
          {paddleError}
        </p>
      )}
      {PAYMENTS_SOON && (
        <p className="mx-auto mt-6 max-w-2xl rounded-lg border border-[rgb(var(--primary))]/40 bg-[rgb(var(--primary))]/10 p-3 text-center text-sm font-semibold text-[rgb(var(--primary))]">
          {t("pricing.paymentsSoon")}
        </p>
      )}
      {checkoutError && !PAYMENTS_SOON && (
        <p className="mx-auto mt-6 max-w-2xl rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-center text-sm text-red-400">
          {checkoutError}
        </p>
      )}
      {!isAuthenticated && (
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs font-semibold text-[rgb(var(--secondary-text))]">
          {t("pricing.loginRequired")}
        </p>
      )}

      <section className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-2">
        <ProPricingCard
          t={t}
          billingInterval={billingInterval}
          onBillingIntervalChange={setBillingInterval}
          monthlyPriceId={subscriptionPlan.monthlyPriceId}
          yearlyPriceId={subscriptionPlan.yearlyPriceId}
          pricesByPriceId={pricesByPriceId}
          priceStatus={priceStatus}
          onCheckout={handleProCheckout}
          checkingOut={checkingOutKey === "pro"}
          activeUntil={activeSubscription?.expiresAt ?? null}
        />

        <CertificateCard
          t={t}
          priceId={certificateProduct.priceId}
          pricesByPriceId={pricesByPriceId}
          priceStatus={priceStatus}
          onBuy={handleCertificateCta}
        />
      </section>

      <section className="mx-auto mt-16 max-w-5xl">
        <div className="text-center">
          <h2 className="text-2xl font-black text-[rgb(var(--text))]">{t("pricing.coins.title")}</h2>
          <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">{t("pricing.coins.subtitle")}</p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {coinPacks.map((pack) => (
            <CoinPackCard
              key={pack.key}
              t={t}
              pack={pack}
              pricesByPriceId={pricesByPriceId}
              priceStatus={priceStatus}
              onBuy={() => handleCoinCheckout(pack.key)}
              checkingOut={checkingOutKey === pack.key}
            />
          ))}
        </div>
      </section>
      <BoostsSection onBuy={handleBoostCheckout} checkingOutKey={checkingOutKey} />
    </div>
  );
}
