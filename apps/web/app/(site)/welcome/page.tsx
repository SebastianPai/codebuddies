"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useTranslation } from "../../../src/i18n/useTranslation";
import { api } from "../../../src/shared/api";
import { PAYMENTS_WITH_WOMPI } from "@/config/payments";

type ReturnState = "checking" | "approved" | "pending" | "declined";

// Esta página es la vuelta después de pagar. Paddle llega con ?compra=ok;
// Wompi con ?compra=wompi&id=<transacción>, y ahí se le pide a la API que
// confirme con Wompi (el navegador nunca decide si se pagó). Sin parámetro
// va a /pricing: antes cualquiera que entrara directo veía "compra
// completada" sin haber comprado nada.
function usePurchaseReturn(): ReturnState | null {
  const router = useRouter();
  const [state, setState] = useState<ReturnState | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const compra = params.get("compra");
    if (compra === "ok" && !PAYMENTS_WITH_WOMPI) {
      // Se lee una sola vez, al llegar: no es un valor que cambie después.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("approved");
      return;
    }
    const transactionId = params.get("id");
    if (compra !== "wompi" || !transactionId) {
      router.replace("/pricing");
      return;
    }
    setState("checking");
    api
      .post<{ status: string }>("/payments/wompi/confirm", { transactionId })
      .then(({ status }) =>
        setState(status === "APPROVED" ? "approved" : status === "PENDING" ? "pending" : "declined"),
      )
      .catch(() => setState("pending"));
  }, [router]);
  return state;
}

export default function WelcomePage() {
  const t = useTranslation();
  const state = usePurchaseReturn();
  if (!state) return null;

  const isWompi = typeof window !== "undefined" && window.location.search.includes("compra=wompi");
  const title = state === "approved" ? t("pricing.welcome.title") : null;
  const body =
    state === "checking"
      ? t("pricing.wompi.confirming")
      : state === "pending"
        ? t("pricing.wompi.pending")
        : state === "declined"
          ? t("pricing.wompi.declined")
          : isWompi
            ? t("pricing.wompi.approvedBody")
            : t("pricing.welcome.body");

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 text-[rgb(var(--text))]">
      <main className="max-w-xl rounded-3xl bg-[rgb(var(--card))] ring-1 ring-[rgb(var(--border)/0.7)] p-8 text-center">
        <Image src="/robot-head.png" alt="" width={56} height={56} className="mx-auto h-14 w-14 object-contain" />
        {title && (
          <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
            {title}
          </h1>
        )}
        <p className="mt-4 flex items-center justify-center gap-2 text-[rgb(var(--secondary-text))]">
          {state === "checking" && <Loader2 className="animate-spin" size={18} />}
          {body}
        </p>
        {state !== "checking" && (
          <Link
            href={state === "declined" ? "/pricing" : "/dashboard"}
            className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110"
          >
            {state === "declined" ? t("pricing.wompi.retry") : t("pricing.welcome.cta")}
          </Link>
        )}
      </main>
    </div>
  );
}
