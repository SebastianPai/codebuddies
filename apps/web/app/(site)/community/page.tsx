"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../../../utils/api";
import { useTranslation } from "../../../src/i18n/useTranslation";
import { useLanguage } from "../../../src/i18n/LanguageContext";

type FeedItem = {
  id: string;
  type: string;
  title: string;
  createdAt: string;
  user: { username: string; avatarUrl: string | null };
};

const LOCALE: Record<string, string> = { es: "es", "en-us": "en", de: "de" };

// La API arma los títulos en inglés ("Completed course: X", "New learner
// joined CodeBuddies") y antes se mostraban tal cual, junto al tipo crudo
// ("COMPLETED_EXERCISE"). Ahora cada tipo es una frase traducida; del título
// solo se toma el nombre del curso, que viene después de ": ".
function courseFromTitle(title: string) {
  const index = title.indexOf(": ");
  return index >= 0 ? title.slice(index + 2) : "";
}

function timeAgo(date: string, lang: string) {
  const seconds = Math.round((new Date(date).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(LOCALE[lang] ?? "es", { numeric: "auto" });
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(0, "minute");
}

export default function CommunityPage() {
  const t = useTranslation();
  const lang = useLanguage()?.lang ?? "es";
  const [feed, setFeed] = useState<FeedItem[] | null>(null);

  useEffect(() => {
    api.get<FeedItem[]>("/community/feed").then(setFeed).catch(() => setFeed([]));
  }, []);

  const describe = (item: FeedItem) => {
    const key = `site.communityEvent.${item.type}`;
    const text = t(key, { course: courseFromTitle(item.title) });
    return text === key ? t("site.communityEvent.DEFAULT") : text;
  };

  return (
    <div className="mx-auto max-w-3xl py-12">
      <h1 className="text-5xl font-extrabold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
        {t("site.community")}
      </h1>
      <p className="mt-3 text-lg text-[rgb(var(--secondary-text))]">{t("site.communityDescription")}</p>

      {feed === null ? (
        <p role="status" className="mt-10 text-[rgb(var(--secondary-text))]">
          {t("courseDetail.loading")}…
        </p>
      ) : feed.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-[rgb(var(--border))] p-10 text-center text-[rgb(var(--secondary-text))]">
          {t("site.communityEmpty")}
        </p>
      ) : (
        <ol className="mt-10 divide-y divide-[rgb(var(--border)/0.6)]">
          {feed.map((item) => (
            <li key={`${item.type}-${item.id}`} className="flex items-start gap-4 py-4">
              <span
                aria-hidden="true"
                className="pixel-corners flex h-10 w-10 shrink-0 items-center justify-center bg-[rgb(var(--card))] text-sm font-bold uppercase text-[rgb(var(--text))]"
              >
                {item.user.username.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="leading-snug">
                  <Link href={`/u/${item.user.username}`} className="font-bold hover:underline">
                    {item.user.username}
                  </Link>{" "}
                  <span className="text-[rgb(var(--text)/0.85)]">{describe(item)}</span>
                </p>
                <time dateTime={item.createdAt} className="mt-1 block text-sm text-[rgb(var(--secondary-text))]">
                  {timeAgo(item.createdAt, lang)}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
