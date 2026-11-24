"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useTranslation } from "../../../src/i18n/useTranslation";


// Esta página es la vuelta de Paddle después de pagar (PricingPageClient
// pone ?compra=ok en la URL de éxito). Antes cualquiera que entrara directo
// veía "compra completada" sin haber comprado nada: sin el parámetro, va a
// /pricing.
function usePurchaseReturn() {
  const router = useRouter();
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    const fromCheckout = new URLSearchParams(window.location.search).get("compra") === "ok";
    if (!fromCheckout) router.replace("/pricing");
    // Se lee una sola vez, al llegar: no es un valor que cambie después.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOk(fromCheckout);
  }, [router]);
  return ok;
}

export default function WelcomePage() {
  const t = useTranslation();
  const purchaseOk = usePurchaseReturn();
  if (!purchaseOk) return null;

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 text-[rgb(var(--text))]">
      <main className="max-w-xl rounded-3xl bg-[rgb(var(--card))] ring-1 ring-[rgb(var(--border)/0.7)] p-8 text-center">
        <Image src="/robot-head.png" alt="" width={56} height={56} className="mx-auto h-14 w-14 object-contain" />
        <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
          {t("pricing.welcome.title")}
        </h1>
        <p className="mt-4 text-[rgb(var(--secondary-text))]">{t("pricing.welcome.body")}</p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110"
        >
          {t("pricing.welcome.cta")}
        </Link>
      </main>
    </div>
  );
}
