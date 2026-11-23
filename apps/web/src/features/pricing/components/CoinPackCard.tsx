"use client";

import { Loader2 } from "lucide-react";
import type { CoinPack } from "@/config/paddle-catalog";
import type { PriceByPriceId } from "../lib/usePricePreview";
import type { Translate } from "./translate.type";
import { CurrencyIcon } from "@/shared/ui/currency-icon";
import { RarityText } from "@/shared/ui/rarity-text";

interface CoinPackCardProps {
  t: Translate;
  pack: CoinPack;
  pricesByPriceId: PriceByPriceId;
  priceStatus: "idle" | "loading" | "ready" | "error";
  onBuy: () => void;
  checkingOut: boolean;
}

export function CoinPackCard({ t, pack, pricesByPriceId, priceStatus, onBuy, checkingOut }: CoinPackCardProps) {
  const formattedTotal = pricesByPriceId[pack.priceId]?.formattedTotals.total;

  return (
    <div
      className={`relative rounded-2xl border p-6 text-center ${
        pack.popular
          ? "border-[rgb(var(--primary)/0.6)] bg-[rgb(var(--card))]"
          : "border-[rgb(var(--border))] bg-[rgb(var(--card))]"
      }`}
    >
      <p className={`h-4 text-xs font-bold ${pack.popular ? "text-[rgb(var(--primary))]" : ""}`}>
        {pack.popular ? t("pricing.coins.mostPopular") : ""}
      </p>
      <CurrencyIcon currency="coins" className="mx-auto mt-3" size={28} />
      {/* Locale fijo ("en-US"): toLocaleString() sin locale explicito usa el
         default del runtime, que difiere entre el servidor (Node) y el
         navegador del visitante -- React tira un mismatch de hidratacion
         (#418) apenas esos dos textos no coinciden byte a byte. */}
      <p className="mt-3 text-2xl font-black">
        <RarityText effect="goldRank">{pack.coins.toLocaleString("en-US")}</RarityText>
      </p>
      <p className="text-sm font-semibold text-[rgb(var(--secondary-text))]">
        {(t.pricing?.coins?.packs?.[pack.key] as string) ?? pack.name}
      </p>
      {pack.bonusCoins ? (
        <p className="mt-1 text-xs font-bold text-green-500">
          {t("pricing.coins.bonus", { bonus: pack.bonusCoins.toLocaleString("en-US") })}
        </p>
      ) : null}

      <div className="mt-4">
        {priceStatus === "loading" || priceStatus === "idle" ? (
          <div className="mx-auto h-7 w-16 animate-pulse rounded bg-[rgba(var(--background),0.6)]" />
        ) : priceStatus === "error" || !formattedTotal ? (
          <p className="text-xs text-red-400">{t("pricing.loadError")}</p>
        ) : (
          <p className="text-xl font-black text-[rgb(var(--text))]">{formattedTotal}</p>
        )}
      </div>

      <button
        onClick={onBuy}
        disabled={checkingOut || priceStatus !== "ready"}
        className={`mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition disabled:opacity-60 ${pack.popular ? "bg-[rgb(var(--primary))] text-[rgb(var(--button-text))] hover:brightness-110" : "border border-[rgb(var(--border))] text-[rgb(var(--text))] hover:border-[rgb(var(--text)/0.5)]"}`}
      >
        {checkingOut && <Loader2 className="animate-spin" size={16} />}
        {t("pricing.coins.cta")}
      </button>
    </div>
  );
}
