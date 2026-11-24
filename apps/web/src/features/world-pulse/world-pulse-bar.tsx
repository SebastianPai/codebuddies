"use client";

import { motion } from "framer-motion";
import { useTranslation } from "@/i18n/useTranslation";
import { Skeleton } from "@/shared/ui";
import { classNames } from "@/shared/utils/class-names";
import { useWorldPulse } from "./use-world-pulse";

function PulseDot({ tone }: { tone: "light" | "dark" }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      <motion.span
        className="absolute inline-flex h-full w-full rounded-full bg-emerald-400"
        animate={{ scale: [1, 1.9, 1], opacity: [0.7, 0, 0.7] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
      <span
        className={classNames(
          "relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400",
          tone === "light" ? "ring-2 ring-white/20" : "ring-2 ring-black/10",
        )}
      />
    </span>
  );
}

interface WorldPulseBarProps {
  variant?: "landing" | "compact";
  className?: string;
}

// Sección 10/11 del pedido de producto: actividad real de la plataforma,
// no inventada. Cada número viene de GET /rankings/world-pulse
// (apps/api), que agrega Completion/UserMissionProgress/Certificate/
// XPTransaction/CoinTransaction de HOY más la presencia SSE en vivo — no
// hay ningún valor hardcodeado ni mínimo artificial acá. Si la plataforma
// todavía tiene poca actividad, este componente lo muestra tal cual.
export function WorldPulseBar({ variant = "landing", className }: WorldPulseBarProps) {
  const t = useTranslation();
  const { pulse, isLoading } = useWorldPulse();
  const tone: "light" | "dark" = variant === "landing" ? "light" : "dark";

  if (isLoading) {
    return (
      <div className={classNames("flex flex-wrap gap-3", className)}>
        <Skeleton className="h-16 w-40 rounded-2xl" />
        <Skeleton className="h-16 w-40 rounded-2xl" />
        <Skeleton className="h-16 w-40 rounded-2xl" />
      </div>
    );
  }

  if (!pulse) return null;

  // Una línea de texto con lo que de verdad pasó hoy. Antes eran 6 cajitas
  // con ícono, casi todas en cero ("0 certificados obtenidos hoy"), y cada
  // una repetía el número dos veces.
  const items = [
    { value: pulse.onlineNow, key: "site.worldPulseOnlineNow" },
    { value: pulse.today.exercisesCompleted, key: "site.worldPulseExercisesToday" },
    { value: pulse.today.missionsCompleted, key: "site.worldPulseMissionsToday" },
    { value: pulse.today.certificatesEarned, key: "site.worldPulseCertificatesToday" },
    { value: pulse.today.xpEarned, key: "site.worldPulseXpToday" },
    { value: pulse.today.coinsEarned, key: "site.worldPulseCoinsToday" },
  ].filter((item) => item.value > 0);
  if (items.length === 0) return null;

  return (
    <div
      className={classNames(
        "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm",
        tone === "light" ? "text-white/75" : "text-[rgb(var(--secondary-text))]",
        className,
      )}
    >
      <PulseDot tone={tone} />
      <span className={classNames("font-semibold", tone === "light" ? "text-white" : "text-[rgb(var(--text))]")}>
        {t("site.worldPulseTitle")}:
      </span>
      {items.map((item, index) => (
        <span key={item.key}>
          {index > 0 && <span aria-hidden="true" className="mr-3 opacity-50">·</span>}
          {t(item.key, { count: item.value.toLocaleString() })}
        </span>
      ))}
    </div>
  );
}
