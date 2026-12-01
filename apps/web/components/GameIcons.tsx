"use client";

import { Flame, Gift, Target } from "lucide-react";
import { AppIcon } from "./AppIcon";
import type { IconProps } from "./PixelIcons";

// Un solo lugar para los íconos de premios. Regalo, racha y misiones usan el
// dibujo subido en /admin/theme-assets; el resto, el pixel art del código.
export { CoinIcon, LessonsIcon, ModulesIcon, TrophyIcon, MedalIcon, CrownIcon, StarIcon } from "./PixelIcons";

export function GiftIcon({ size = 16, className }: IconProps) {
  return <AppIcon slot="ICON_REWARDS_HUB" size={size} className={className} fallback={<Gift size={size} className={className} aria-hidden="true" />} />;
}

export function FlameIcon({ size = 16, className }: IconProps) {
  return <AppIcon slot="ICON_STREAK" size={size} className={className} fallback={<Flame size={size} className={className} aria-hidden="true" />} />;
}

export function MissionsIcon({ size = 16, className }: IconProps) {
  return <AppIcon slot="ICON_MISSIONS" size={size} className={className} fallback={<Target size={size} className={className} aria-hidden="true" />} />;
}
