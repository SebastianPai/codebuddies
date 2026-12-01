"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, CreditCard } from "lucide-react";
import { useTranslation } from "../../../../src/i18n/useTranslation";
import { api } from "../../../../src/shared/api";
import { useAuth } from "../../../../hooks/useAuth";
import { PAYMENTS_WITH_WOMPI } from "@/config/payments";

export default function BillingPage() {
  return PAYMENTS_WITH_WOMPI ? <WompiBilling /> : <PaddleBillingPortal />;
}

// Pro prepago: no hay portal ni renovación, solo hasta cuándo dura.
function WompiBilling() {
  const t = useTranslation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [state, setState] = useState<{ expiresAt: string | null } | "loading" | "error">("loading");

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      window.location.href = "/login?redirect=/account/billing";
      return;
    }
    api
      .get<{ expiresAt: string } | null>("/subscriptions/premium/me")
      .then((sub) => setState({ expiresAt: sub?.expiresAt ?? null }))
      .catch(() => setState("error"));
  }, [authLoading, isAuthenticated]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 text-center text-[rgb(var(--text))]">
      {state === "loading" ? (
        <Loader2 className="animate-spin text-[rgb(var(--secondary-text))]" size={20} />
      ) : (
        <div className="max-w-md">
          <CreditCard className="mx-auto text-[rgb(var(--primary))]" size={32} />
          <h1 className="mt-4 text-2xl font-extrabold">{t("pricing.wompi.billingTitle")}</h1>
          <p className="mt-3 text-[rgb(var(--secondary-text))]">
            {state === "error"
              ? t("pricing.wompi.billingError")
              : state.expiresAt
                ? t("pricing.wompi.billingActive", { date: new Date(state.expiresAt).toLocaleDateString() })
                : t("pricing.wompi.billingNone")}
          </p>
          <Link href="/pricing" className="mt-4 inline-block underline text-[rgb(var(--primary))]">
            {t("pricing.wompi.billingCta")}
          </Link>
        </div>
      )}
    </div>
  );
}

function PaddleBillingPortal() {
  const t = useTranslation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      window.location.href = "/login?redirect=/account/billing";
      return;
    }

    // Autenticado via fetch (Bearer token) -- luego window.location.href
    // hace la redirección real del navegador al portal hosteado de Paddle.
    api
      .get<{ url: string }>("/subscriptions/premium/billing-portal")
      .then((res) => {
        window.location.href = res.url;
      })
      .catch((err: { status?: number; message?: string }) => {
        // 400 = todavía no hay ninguna compra: el servidor explica por qué.
        setError(err?.status === 400 && err.message ? err.message : t("pricing.billing.error"));
      });
  }, [authLoading, isAuthenticated, t]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 text-center text-[rgb(var(--text))]">
      {error ? (
        <div>
          <p className="text-red-400">{error}</p>
          <Link href="/pricing" className="mt-4 inline-block underline text-[rgb(var(--primary))]">
            {t("pricing.billing.backToPricing")}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <CreditCard className="text-[rgb(var(--primary))]" size={32} />
          <Loader2 className="animate-spin text-[rgb(var(--secondary-text))]" size={20} />
          <p className="text-[rgb(var(--secondary-text))]">{t("pricing.billing.redirecting")}</p>
        </div>
      )}
    </div>
  );
}
