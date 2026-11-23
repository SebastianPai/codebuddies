"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HomeParallax } from "../../../components/HomeParallax";
import { useTranslation } from "@/i18n/useTranslation";
import { LoopVideo } from "./LoopVideo";
import { CONTAINER, IMPACT, PrimaryButton, SecondaryButton, withAccent } from "./ui";

// Clips reales (MP4 livianos que se cargan al verse). El primero es un
// ejercicio de un curso: aprender es lo principal; el resto, complemento.
const SLIDES = [
  { key: "exercise", src: "/home/learn-code.mp4", poster: "/home/learn-code-poster.webp", width: 810, height: 620, altKey: "home.hero.exerciseAlt" },
  { key: "studio", src: "/home/studio-start.mp4", poster: "/home/studio-start-poster.webp", width: 960, height: 492, altKey: "home.studio.clipAlt" },
  { key: "world", src: "/home/world-build.mp4", poster: "/home/world-build-poster.webp", width: 860, height: 600, altKey: "home.game.buildAlt" },
] as const;

const SLIDE_MS = 8000;

// Primera impresión al estilo red.org: titular gigante en mayúscula cursiva
// con la palabra clave entre paréntesis, y debajo un "escenario" con clips
// reales que van rotando, etiquetas monoespaciadas en las esquinas y puntos
// de navegación. El fondo parallax de /admin/theme-assets sigue igual.
export function HomeHero() {
  const t = useTranslation();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const slide = SLIDES[active];

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && !reduced.matches),
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const autoplay = inView && !paused;
  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % SLIDES.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [autoplay, active]);

  return (
    <section className="relative isolate">
      <HomeParallax />
      <div className={`${CONTAINER} relative z-10 pb-16 pt-32 sm:pt-36 lg:pb-24 lg:pt-40`}>
        <div
          className="mx-auto flex max-w-5xl flex-col items-center text-center"
        >
          <h1
            className={`${IMPACT} text-balance text-[clamp(3.4rem,10vw,8.5rem)] leading-[0.86] tracking-[-0.01em] [text-shadow:0_2px_30px_rgba(0,0,0,0.35)]`}
          >
            {withAccent(t("home.hero.headline"))}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[rgb(var(--text)/0.88)] [text-shadow:0_1px_14px_rgba(0,0,0,0.75)]">
            {t("home.hero.text")}
          </p>
          <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <PrimaryButton href="/register">{t("home.hero.ctaPrimary")}</PrimaryButton>
            <SecondaryButton href="#cursos" className="bg-[rgb(var(--background)/0.5)] backdrop-blur">
              {t("home.hero.ctaSecondary")}
            </SecondaryButton>
          </div>
        </div>

        <div
          ref={stageRef}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          role="region"
          aria-roledescription="carousel"
          aria-label={t("home.hero.stageLabel")}
          className="relative mx-auto mt-14 max-w-5xl overflow-hidden rounded-[2rem] bg-[#0c0e12] ring-1 ring-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
        >
          <div className="relative aspect-[4/3] sm:aspect-[16/9]">
            <AnimatePresence initial={false}>
              <motion.div
                key={slide.key}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="absolute inset-0"
              >
                {/* Fondo: el mismo póster ampliado y difuminado, para que clips
                    de distinta proporción llenen el escenario sin recortarse. */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 scale-110 bg-cover bg-center opacity-60 blur-2xl"
                  style={{ backgroundImage: `url(${slide.poster})` }}
                />
                <div className="absolute inset-x-4 bottom-14 top-4 sm:inset-x-8 sm:bottom-16 sm:top-8">
                  <LoopVideo
                    src={slide.src}
                    poster={slide.poster}
                    width={slide.width}
                    height={slide.height}
                    label={t(slide.altKey)}
                    className="h-full! object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.5)]"
                  />
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-5 pb-4 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-white/75 sm:px-7 sm:pb-5 sm:text-[11px]">
              <span className="min-w-0 truncate" aria-live="polite">{t(`home.hero.slides.${slide.key}`)}</span>
              <div className="flex shrink-0 items-center gap-1.5">
                {SLIDES.map((item, index) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActive(index)}
                    aria-label={t("home.hero.slideNav", { n: index + 1 })}
                    aria-current={index === active}
                    className="flex h-6 items-center px-0.5 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                        index === active ? "w-6 bg-white" : "w-1.5 bg-white/45 hover:bg-white/75"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
