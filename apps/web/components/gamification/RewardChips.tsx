"use client";

import { BadgeCheck, PawPrint, Shield, Sofa, Sparkles, Zap } from "lucide-react";
import { GiftIcon, MedalIcon, StarIcon } from "@/../components/GameIcons";
import type { RewardConfig } from "./gamification-types";
import { useTranslation } from "../../src/i18n/useTranslation";

import { CurrencyIcon } from "@/shared/ui/currency-icon";
import { AppIcon } from "../AppIcon";
const iconByType: Record<string, React.ReactNode> = {
  COINS: <CurrencyIcon currency="coins" size={14} />,
  XP: <AppIcon slot="ICON_XP" size={14} fallback={<Zap size={14} />} />,
  ITEM: <GiftIcon size={14} />,
  AVATAR_ITEM: <Sparkles size={14} />,
  FURNITURE: <Sofa size={14} />,
  PET: <PawPrint size={14} />,
  BADGE: <BadgeCheck size={14} />,
  TITLE: <MedalIcon size={14} />,
  ROLE: <Shield size={14} />,
  CUSTOM: <StarIcon size={14} />,
};

export default function RewardChips({ rewards }: { rewards: RewardConfig[] }) {
  const t = useTranslation();
  // El tipo llegaba crudo ("6 COINS", "1 AVATAR_ITEM"): se muestra traducido.
  const typeLabel = (type: string) => {
    const key = `gamification.rewardType.${type}`;
    const label = t(key);
    return label === key ? type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ") : label;
  };
  if (!rewards.length) {
    return <span className="text-sm text-[rgb(var(--secondary-text))]">{t("gamification.noRewards")}</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {rewards.map((reward, index) => {
        const type = String(reward.type).toUpperCase();
        return (
          <span
            key={`${type}-${index}`}
            className="inline-flex items-center gap-1 rounded-md border border-[rgb(var(--border))] bg-[rgb(var(--background))] px-2.5 py-1 text-xs font-bold text-[rgb(var(--text))]"
          >
            <span className="text-[rgb(var(--primary))]">{iconByType[type] ?? iconByType.CUSTOM}</span>
            {reward.label ?? `${reward.amount ? `${reward.amount} ` : ""}${typeLabel(type)}`}
          </span>
        );
      })}
    </div>
  );
}
