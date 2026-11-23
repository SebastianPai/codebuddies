"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "@/i18n/useTranslation";
import { CONTAINER, IMPACT, Reveal, withAccent } from "./ui";

// Cierre al estilo de la tarjeta partida de red.org: a la izquierda una
// captura real del mundo, a la derecha un bloque del color principal con el
// titular gigante y la acción. La lección 1 sin cuenta ya se ofrece en cada
// curso; acá la acción principal es crear la cuenta.
export function HomeFinalCta() {
  const t = useTranslation();

  return (
    <section className="pb-24 pt-4 sm:pb-32">
      <div className={`${CONTAINER} grid gap-5 lg:grid-cols-2`}>
        <Reveal className="relative min-h-[18rem] overflow-hidden rounded-[2rem] bg-[#0f1219] ring-1 ring-white/10">
          <Image
            src="/home/world-house-sm.webp"
            alt={t("home.final.imageAlt")}
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            className="object-cover"
          />
        </Reveal>

        <Reveal
          delay={0.08}
          className="flex flex-col justify-between gap-10 rounded-[2rem] bg-[rgb(var(--primary))] px-7 py-10 text-[rgb(var(--button-text))] sm:px-10 sm:py-12"
        >
          <h2 className={`${IMPACT} text-balance text-5xl leading-[0.9] sm:text-6xl [&_[data-accent]]:text-inherit!`}>
            {withAccent(t("home.final.title"))}
          </h2>
          <div>
            <p className="max-w-md text-lg font-semibold leading-relaxed opacity-90">{t("home.final.text")}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[rgb(var(--button-text))] px-6 font-bold text-[rgb(var(--primary))] transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--button-text))]"
              >
                {t("home.final.primary")}
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-black/20 px-6 font-bold transition-colors duration-200 hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--button-text))]"
              >
                {t("home.final.secondary")}
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
