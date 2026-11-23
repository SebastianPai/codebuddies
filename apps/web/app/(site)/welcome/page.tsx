"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslation } from "../../../src/i18n/useTranslation";

export default function WelcomePage() {
  const t = useTranslation();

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
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--primary))] px-6 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110"
        >
          {t("pricing.welcome.cta")}
        </Link>
      </main>
    </div>
  );
}
