"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GiftIcon } from "@/../components/GameIcons";
import { api } from "../../../../utils/api";
import { useTranslation } from "../../../i18n/useTranslation";

interface ProgramStatus {
  enabled: boolean;
  appliesToCourse: boolean;
}

// NF43: el programa de referidos es una config global única (ver
// referrals.service.ts#getProgramStatus) — esto solo decide si vale la pena
// mostrar el banner en ESTE curso puntual, no implica que cada curso tenga
// su propio programa independiente.
export function ReferralCourseBanner({ courseId }: { courseId: string }) {
  const t = useTranslation();
  const [status, setStatus] = useState<ProgramStatus | null>(null);

  useEffect(() => {
    api
      .get<ProgramStatus>(`/referrals/program-status?courseId=${courseId}`)
      .then(setStatus)
      .catch(() => setStatus(null));
  }, [courseId]);

  if (!status?.appliesToCourse) return null;

  return (
    <Link
      href="/referrals"
      className="inline-flex items-center gap-2 text-sm font-semibold text-[rgb(var(--secondary-text))] transition-colors hover:text-[rgb(var(--text))]"
    >
      <GiftIcon size={16} />
      <span className="underline decoration-[rgb(var(--text)/0.25)] underline-offset-4">
        {t("site.referralCourseBanner")}
      </span>
    </Link>
  );
}
