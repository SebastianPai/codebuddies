"use client";

import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { useTranslation } from "../../src/i18n/useTranslation";
import { useThemeAsset } from "../../hooks/useThemeAsset";
import { ThemeFramedPhoto } from "../ThemeFramedPhoto";

// Marco común de login y registro. Antes ambas páginas imitaban una terminal
// ("ACCESO_ SISTEMA", "> Inicializando protocolo...", "AUTH_MODULE_V2",
// campos "EMAIL_ADDRESS_") y lucían como plantilla. Ahora: el formulario a la
// izquierda y, a la derecha, una captura real del producto con lo que se gana
// al tener cuenta. La foto de admin/theme-assets (AUTH_HERO_PHOTO), si hay
// una activa, reemplaza a la captura.
// Una captura real distinta para cada página, que muestra lo que dice el
// título: en el login, tu avatar con su nivel, XP y monedas; en el registro,
// una sala armada con lo que se compra con monedas.
const CAPTURES = {
  login: {
    src: "/home/game-walk-poster.webp",
    width: 1120,
    height: 630,
    altKey: "auth.loginCaptureAlt",
    captionKey: "auth.loginCaptureCaption",
  },
  register: {
    src: "/home/world-night-poster.webp",
    width: 800,
    height: 576,
    altKey: "auth.registerCaptureAlt",
    captionKey: "auth.registerCaptureCaption",
  },
} as const;

export function AuthShell({
  mode,
  title,
  subtitle,
  children,
}: {
  mode: "login" | "register";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const t = useTranslation();
  const authPhoto = useThemeAsset("AUTH_HERO_PHOTO");
  const benefits = [t("auth.benefit1"), t("auth.benefit2"), t("auth.benefit3")];
  const capture = CAPTURES[mode];

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center py-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-[rgb(var(--card))] ring-1 ring-[rgb(var(--border)/0.7)] md:grid-cols-[1.05fr_1fr]">
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 md:px-12">
          <div
            role="tablist"
            aria-label={t("auth.switchLabel")}
            className="mb-8 inline-flex self-start rounded-full bg-[rgb(var(--background))] p-1 ring-1 ring-[rgb(var(--border)/0.7)]"
          >
            <AuthTab href="/login" active={mode === "login"} label={t("auth.login")} />
            <AuthTab href="/register" active={mode === "register"} label={t("auth.signup")} />
          </div>

          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl [font-family:var(--font-home-display),system-ui,sans-serif]">
            {title}
          </h1>
          <p className="mt-2 text-[rgb(var(--secondary-text))]">{subtitle}</p>

          <div className="mt-8">{children}</div>
        </div>

        <aside className="relative hidden flex-col justify-center gap-10 bg-[#0f1219] p-10 text-white md:flex">
          <div>
            <p className="text-3xl leading-[0.95] [font-family:var(--font-home-impact),system-ui,sans-serif] font-black uppercase italic">
              {mode === "login" ? t("auth.loginAsideTitle") : t("auth.registerAsideTitle")}
            </p>
            <ul className="mt-6 space-y-3">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-white/80">
                  <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[rgb(var(--primary))]" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>

          <figure>
            <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
              {authPhoto ? (
                <ThemeFramedPhoto asset={authPhoto} alt="" className="aspect-[4/3] w-full" />
              ) : (
                <Image
                  src={capture.src}
                  alt={t(capture.altKey)}
                  width={capture.width}
                  height={capture.height}
                  sizes="420px"
                  className="h-auto w-full"
                />
              )}
            </div>
            {!authPhoto && <figcaption className="mt-3 text-sm text-white/60">{t(capture.captionKey)}</figcaption>}
          </figure>
        </aside>
      </div>
    </div>
  );
}

function AuthTab({ href, active, label }: { href: string; active: boolean; label: string }) {
  const className = `rounded-full px-5 py-2 text-sm font-bold transition-colors ${
    active ? "bg-[rgb(var(--text))] text-[rgb(var(--background))]" : "text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))]"
  }`;
  return active ? (
    <span role="tab" aria-selected="true" className={className}>
      {label}
    </span>
  ) : (
    <Link role="tab" aria-selected="false" href={href} className={className}>
      {label}
    </Link>
  );
}

// Mensaje de error del formulario.
export function AuthError({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl bg-[rgb(var(--error)/0.1)] px-4 py-3 text-sm font-semibold text-[rgb(var(--error-text))]">
      {message}
    </div>
  );
}

export const AUTH_SUBMIT =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))]";
