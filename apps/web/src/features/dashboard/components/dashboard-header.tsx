import { Flame, Trophy, Zap } from "lucide-react";
import { useTranslation } from "@/i18n/useTranslation";
import { CurrencyIcon } from "@/shared/ui/currency-icon";
import { AppIcon } from "../../../../components/AppIcon";
import { RarityText } from "@/shared/ui/rarity-text";
import type { DashboardUser } from "../types/dashboard";

interface DashboardHeaderProps {
  user: DashboardUser;
  xp: number;
  coins: number;
  streak: number;
  rank: number | null;
}

export function DashboardHeader({ user, xp, coins, streak, rank }: DashboardHeaderProps) {
  const t = useTranslation();
  const stats = [
    { icon: <AppIcon slot="ICON_XP" size={18} fallback={<Zap size={18} />} />, label: "XP", value: xp.toLocaleString() },
    { icon: <AppIcon slot="ICON_STREAK" size={18} fallback={<Flame size={18} />} />, label: t("dashboard.streak"), value: String(streak) },
    {
      icon: <CurrencyIcon currency="coins" size={18} />,
      label: t("site.coinsLabel"),
      value: <RarityText effect="goldRank">{coins.toLocaleString()}</RarityText>,
    },
    ...(rank ? [{ icon: <AppIcon slot="ICON_RANKINGS" size={18} fallback={<Trophy size={18} />} />, label: t("dashboard.rank"), value: `#${rank}` }] : []),
  ];
  return (
    <section className="mb-8">
      <div className="rounded-3xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-6 md:p-8">
        <div className="flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="text-4xl font-black leading-none tracking-tight md:text-6xl">
              {t("dashboard.hello")}{" "}
              <RarityText effect={user.nameEffectId} className="text-[rgb(var(--primary))]">
                {user.username}
              </RarityText>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[rgb(var(--secondary-text))] md:text-base">
              {t("dashboard.description")}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-10 gap-y-5">
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse">
                <dt className="mt-1 flex items-center gap-1.5 text-sm text-[rgb(var(--secondary-text))]">
                  <span className="text-[rgb(var(--primary))]">{stat.icon}</span>
                  {stat.label}
                </dt>
                <dd className="text-3xl font-extrabold tabular-nums">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
