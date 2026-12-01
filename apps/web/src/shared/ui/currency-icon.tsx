"use client";

import { Gem } from "lucide-react";
import { CoinIcon, TrophyIcon } from "@/../components/GameIcons";
import { classNames } from "@/shared/utils/class-names";
import { useThemeAsset } from "../../../hooks/useThemeAsset";
import { ThemeImage } from "../../../components/ThemeImage";
import { usePixelSnap } from "../../../hooks/usePixelSnap";

interface CurrencyIconProps {
  currency: "coins" | "gems";
  size?: number;
  className?: string;
}

// Imagen administrable (/admin/theme-assets): si hay una variante activa
// se usa en TODA la web; si no, el ícono de siempre. Pixelada a propósito
// para que los íconos pixel art no se vean borrosos al escalarse.
const PIXEL_STYLE = { imageRendering: "pixelated" as const, objectFit: "contain" as const };

/** Coin/gem icon with the shared premium currency identity color. */
export function CurrencyIcon({ currency, size = 14, className }: CurrencyIconProps) {
  const coinAsset = useThemeAsset("COIN_ICON");
  const snap = usePixelSnap(currency === "coins" ? coinAsset?.imageUrl : null, size);
  if (currency === "coins" && coinAsset) {
    return (
      <ThemeImage
        asset={coinAsset}
        fallbackSrc=""
        alt="coins"
        size={snap.size}
        className={classNames("inline-block shrink-0 align-middle", className)}
        style={{ ...PIXEL_STYLE, imageRendering: snap.rendering, width: coinAsset.mode === "SPRITE" ? undefined : snap.size, height: snap.size }}
      />
    );
  }
  if (currency === "coins") return <CoinIcon size={size} className={classNames("inline-block align-middle", className)} />;
  return <Gem size={size} className={classNames("cb-fx-currency-gems", className)} />;
}

/** Ícono de logro, administrable igual que la moneda (slot ACHIEVEMENT_ICON). */
export function AchievementIcon({ size = 16, className }: { size?: number; className?: string }) {
  const asset = useThemeAsset("ACHIEVEMENT_ICON");
  const snap = usePixelSnap(asset?.imageUrl, size);
  if (asset) {
    return (
      <ThemeImage
        asset={asset}
        fallbackSrc=""
        alt="achievement"
        size={snap.size}
        className={classNames("inline-block shrink-0 align-middle", className)}
        style={{ ...PIXEL_STYLE, imageRendering: snap.rendering, width: asset.mode === "SPRITE" ? undefined : snap.size, height: snap.size }}
      />
    );
  }
  return <TrophyIcon size={size} className={className} />;
}
