"use client";

import { Code2, DoorOpen, GraduationCap, Swords, Target, Users, Zap } from "lucide-react";
import { CrownIcon, FlameIcon, GiftIcon, LessonsIcon, MedalIcon, MissionsIcon, TrophyIcon } from "@/../components/GameIcons";
import type { ComponentType } from "react";
import { motion } from "framer-motion";
import GamificationProgress from "./GamificationProgress";
import RewardChips from "./RewardChips";
import type { MissionItem } from "./gamification-types";
import { useTranslation } from "../../src/i18n/useTranslation";
import { Badge, Button } from "../../src/shared/ui";

// La API manda el ícono como nombre ("target", "Flame"...). Antes se
// imprimía ese texto dentro del cuadrito en vez de dibujar el ícono.
const MISSION_ICONS: Record<string, ComponentType<{ size?: number; className?: string }>> = {
  target: MissionsIcon,
  flame: FlameIcon,
  trophy: TrophyIcon,
  medal: MedalIcon,
  dooropen: DoorOpen,
  swords: Swords,
  graduationcap: GraduationCap,
  crown: CrownIcon,
  code: Code2,
  bookopen: LessonsIcon,
  award: MedalIcon,
  zap: Zap,
  users: Users,
  gift: GiftIcon,
};

function MissionIcon({ name }: { name?: string | null }) {
  const Icon = (name && MISSION_ICONS[name.replace(/[^a-z]/gi, "").toLowerCase()]) || Target;
  return <Icon size={24} />;
}

const statusBadgeVariant: Record<string, "default" | "primary" | "warning" | "success"> = {
  PENDING: "default",
  IN_PROGRESS: "primary",
  COMPLETED: "warning",
  CLAIMED: "success",
};

export default function MissionCard({
  mission,
  onClaim,
  claiming,
}: {
  mission: MissionItem;
  onClaim: (id: string) => void;
  claiming?: boolean;
}) {
  const t = useTranslation();
  const statusLabels: Record<string, string> = {
    PENDING: t("gamification.pending"),
    IN_PROGRESS: t("gamification.inProgress"),
    COMPLETED: t("gamification.completed"),
    CLAIMED: t("gamification.claimed"),
  };
  const canClaim = mission.progress.status === "COMPLETED";
  const current = Math.min(mission.progress.currentValue, mission.progress.targetValue);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl bg-[rgb(var(--card))] p-5 ring-1 ring-[rgb(var(--border)/0.7)]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--background))] text-[rgb(var(--text))]">
            <MissionIcon name={typeof mission.icon === "string" ? mission.icon : null} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black">{mission.name}</h2>
              <Badge variant={statusBadgeVariant[mission.progress.status] ?? "default"}>
                {statusLabels[mission.progress.status] ?? mission.progress.status}
              </Badge>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[rgb(var(--secondary-text))]">{mission.description}</p>
          </div>
        </div>
        {canClaim && (
          <Button
            variant="primary"
            onClick={() => onClaim(mission.id)}
            isLoading={claiming}
            aria-label={`${t("gamification.claim")}: ${mission.name}`}
          >
            <GiftIcon size={16} />
            {t("gamification.claim")}
          </Button>
        )}
      </div>

      <div className="mt-5">
        <GamificationProgress
          current={current}
          target={mission.progress.targetValue}
          label={`${current} / ${mission.progress.targetValue}`}
        />
      </div>

      <div className="mt-4">
        <RewardChips rewards={mission.rewards} />
      </div>
    </motion.article>
  );
}
