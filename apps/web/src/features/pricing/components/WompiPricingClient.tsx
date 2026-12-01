"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslation } from "../../../i18n/useTranslation";
import { api, type ApiException } from "../../../shared/api";
import { useAuth } from "../../../../hooks/useAuth";

// /pricing cuando los pagos van por Wompi (NEXT_PUBLIC_PAYMENTS_PROVIDER=wompi):
// solo Pro, prepago en pesos colombianos. El precio viene de la API (nunca se
// arma acá) y el cobro pasa en el Web Checkout de Wompi.

type PlanKey = "pro_monthly" | "pro_yearly";

interface WompiPlans {
  enabled: boolean;
  lessonLimits?: boolean;
  currency: string;
  plans: { key: PlanKey; amountCop: number; months: number }[];
}

interface ActivePremiumSubscription {
  expiresAt: string;
}

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function WompiPricingClient() {
  const t = useTranslation();
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [plans, setPlans] = useState<WompiPlans | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [planKey, setPlanKey] = useState<PlanKey>("pro_yearly");
  const [active, setActive] = useState<ActivePremiumSubscription | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<WompiPlans>("/payments/wompi/plans")
      .then(setPlans)
      .catch(() => setLoadFailed(true));
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get<ActivePremiumSubscription | null>("/subscriptions/premium/me")
      .then(setActive)
      .catch(() => setActive(null));
  }, [isAuthenticated]);

  const monthly = plans?.plans.find((p) => p.key === "pro_monthly");
  const yearly = plans?.plans.find((p) => p.key === "pro_yearly");
  const selected = planKey === "pro_monthly" ? monthly : yearly;
  const savingPercent =
    monthly && yearly
      ? Math.round((1 - yearly.amountCop / (monthly.amountCop * 12)) * 100)
      : 0;
  const features = [
    ...(plans?.lessonLimits ? [t("pricing.wompi.allLessons")] : []),
    ...((t.pricing?.wompi?.features ?? []) as string[]),
  ];
  const paymentsSoon = plans !== null && !plans.enabled;

  async function handleCheckout() {
    if (paymentsSoon) return;
    if (!isAuthenticated) {
      router.push("/login?redirect=/pricing");
      return;
    }
    setError(null);
    setCheckingOut(true);
    try {
      const res = await api.post<{ checkoutUrl: string }>("/payments/wompi/checkout", {
        plan: planKey,
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      const e = err as ApiException | undefined;
      setError(
        e?.status === 503
          ? t("pricing.wompi.soon")
          : e?.status && e.status >= 400 && e.status < 500 && e.status !== 401 && e.message
            ? e.message
            : t("pricing.checkoutError"),
      );
      setCheckingOut(false);
    }
  }

  return (
    <div className="py-12">
      <section className="text-center">
        <h1 className="text-5xl font-black text-[rgb(var(--text))]">{t("pricing.title")}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-[rgb(var(--secondary-text))]">{t("pricing.subtitle")}</p>
      </section>

      {paymentsSoon && (
        <p className="mx-auto mt-6 max-w-2xl rounded-lg border border-[rgb(var(--primary))]/40 bg-[rgb(var(--primary))]/10 p-3 text-center text-sm font-semibold text-[rgb(var(--primary))]">
          {t("pricing.wompi.soon")}
        </p>
      )}
      {error && (
        <p className="mx-auto mt-6 max-w-2xl rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-center text-sm text-red-400">
          {error}
        </p>
      )}
      {!isAuthenticated && (
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs font-semibold text-[rgb(var(--secondary-text))]">
          {t("pricing.loginRequired")}
        </p>
      )}

      <section className="mx-auto mt-12 max-w-md">
        <div className="rounded-2xl border-2 border-[rgb(var(--primary))] bg-[rgb(var(--card))] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.15)]">
          <h2 className="text-2xl font-black text-[rgb(var(--text))]">{t("pricing.pro.name")}</h2>
          <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">{plans?.lessonLimits ? t("pricing.wompi.descriptionLimits") : t("pricing.wompi.description")}</p>

          <div className="mt-6 flex items-center gap-1 rounded-full bg-[rgba(var(--background),0.6)] p-1">
            {(["pro_monthly", "pro_yearly"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlanKey(key)}
                className={`flex-1 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                  planKey === key
                    ? "bg-[rgb(var(--button))] text-[rgb(var(--button-text))]"
                    : "text-[rgb(var(--secondary-text))]"
                }`}
              >
                {key === "pro_monthly" ? t("pricing.pro.monthly") : t("pricing.pro.yearly")}
                {key === "pro_yearly" && savingPercent > 0 && (
                  <span className="ml-1.5 rounded-full bg-green-500/15 px-1.5 py-0.5 text-[10px] font-black text-green-500">
                    {t("pricing.wompi.yearlySaving", { percent: String(savingPercent) })}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {loadFailed ? (
              <p className="text-sm text-red-400">{t("pricing.loadError")}</p>
            ) : !selected ? (
              <div className="h-11 w-40 animate-pulse rounded bg-[rgba(var(--background),0.6)]" />
            ) : (
              <>
                <p className="text-4xl font-black text-[rgb(var(--text))]">
                  {cop.format(selected.amountCop)}
                  <span className="text-base font-semibold text-[rgb(var(--secondary-text))]">
                    {planKey === "pro_monthly" ? t("pricing.wompi.perMonth") : t("pricing.wompi.perYear")}
                  </span>
                </p>
                {planKey === "pro_yearly" && monthly && yearly && savingPercent > 0 && (
                  // Comparación real: 12 meses pagando el plan mensual contra el
                  // anual. Nada de precios "antes" inventados.
                  <div className="mt-3 space-y-1 text-sm">
                    <p className="font-semibold text-[rgb(var(--text))]">
                      {t("pricing.wompi.yearlyPerMonth", { amount: cop.format(Math.round(yearly.amountCop / 12)) })}
                    </p>
                    <p className="text-[rgb(var(--secondary-text))]">
                      {t("pricing.wompi.yearlyCompare")}{" "}
                      <span className="line-through">{cop.format(monthly.amountCop * 12)}</span>{" "}
                      <span className="font-bold text-green-600">
                        {t("pricing.wompi.yearlySavings", { amount: cop.format(monthly.amountCop * 12 - yearly.amountCop) })}
                      </span>
                    </p>
                  </div>
                )}
                <p className="mt-2 text-xs text-[rgb(var(--secondary-text))]">{t("pricing.wompi.oneTime")}</p>
              </>
            )}
          </div>

          {active && (
            <div className="mt-6 flex items-start gap-2 rounded-xl border border-[rgb(var(--primary))]/40 bg-[rgb(var(--primary))]/10 px-4 py-3 text-sm font-semibold text-[rgb(var(--primary))]">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              {t("pricing.wompi.activeUntil", { date: new Date(active.expiresAt).toLocaleDateString() })}
            </div>
          )}

          <button
            onClick={handleCheckout}
            disabled={checkingOut || !selected || paymentsSoon}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 py-3 font-black text-[rgb(var(--button-text))] shadow-lg transition-all hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
          >
            {checkingOut && <Loader2 className="animate-spin" size={18} />}
            {active ? t("pricing.wompi.extendCta") : t("pricing.wompi.cta")}
          </button>
          <p className="mt-3 text-center text-xs text-[rgb(var(--secondary-text))]">{t("pricing.wompi.methods")}</p>

          <div className="mt-8 border-t border-[rgb(var(--border))] pt-6">
            <p className="text-xs font-black uppercase tracking-wide text-[rgb(var(--secondary-text))]">
              {t("pricing.pro.featuresTitle")}
            </p>
            <ul className="mt-4 space-y-3">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-sm text-[rgb(var(--text))]">
                  <Check size={18} className="mt-0.5 shrink-0 text-[rgb(var(--primary))]" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
