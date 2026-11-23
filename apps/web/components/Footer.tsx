"use client";

import Link from "next/link";
import { useThemeAsset } from "../hooks/useThemeAsset";
import { ThemeImage } from "./ThemeImage";
import { useTranslation } from "../src/i18n/useTranslation";
import { openCookieSettings } from "./consent/consent";

export default function Footer() {
  const t = useTranslation();
  const logoAsset = useThemeAsset("LOGO");

  const linkClass =
    "text-white/70 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none focus-visible:underline";

  // Sobrio a propósito: antes tenía un "ESTADO: EN LÍNEA" que no medía nada,
  // una textura cargada de un sitio externo, un brillo difuso y frases tipo
  // "// Protocolo de aprendizaje activado". Ahora: el mismo logo del navbar,
  // una frase real sobre el producto y los enlaces.
  return (
    <footer className="border-t border-white/10 bg-[#090b0e] px-4 py-14 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <ThemeImage asset={logoAsset} fallbackSrc="/robot-head.png" alt="" size={32} className="h-8 w-8 object-contain" />
              <span className="text-xl font-bold tracking-tight">
                {t("navbar.brandCode")}
                <span className="text-[rgb(var(--primary))]">{t("navbar.brandBuddies")}</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-white/65">{t.footer.brand.description}</p>
            {/* Cada idioma con su propio nombre: así se lee igual en las tres versiones. */}
            <p className="text-xs text-white/50">
              {t.footer.brand.languages}: <span lang="es">Español</span> ·{" "}
              <span lang="en">English</span> · <span lang="de">Deutsch</span>
            </p>
          </div>

          <nav aria-label={t.footer.directory.title}>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white/45">{t.footer.directory.title}</h4>
            {/* Antes el href se armaba con el texto traducido
                ("/módulos", "/mi-progreso"...): todos daban 404. */}
            <ul className="space-y-2.5 text-sm">
              {[
                { label: t.footer.directory.modules, href: "/courses" },
                { label: t.footer.directory.progress, href: "/dashboard" },
                { label: t.footer.directory.badges, href: "/badges" },
                { label: t.footer.directory.ranking, href: "/rankings" },
              ].map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t.footer.support.title}>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white/45">{t.footer.support.title}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/community" className={linkClass}>
                  {t.footer.support.community}
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className={linkClass}>
                  {t("navbar.refunds")}
                </Link>
              </li>
              <li>
                <Link href="/about" className={linkClass}>
                  {t.footer.support.about}
                </Link>
              </li>
              <li>
                <Link href="/contact" className={linkClass}>
                  {t.footer.support.contact}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Barra Legal Final */}
        <div className="mt-8 flex flex-col items-center justify-between gap-5 text-xs text-white/50 md:flex-row">
          <p>
            © {new Date().getFullYear()} CodeBuddies · {t.footer.madeWith.line1} {t.footer.legal.location},{" "}
            {t.footer.madeWith.country}
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
            <Link href="/privacy" className="hover:text-white">
              {t.footer.legal.privacy}
            </Link>
            <Link href="/terms" className="hover:text-white">
              {t.footer.legal.terms}
            </Link>
            <Link href="/refund-policy" className="hover:text-white">
              {t("navbar.refunds")}
            </Link>
            <Link href="/cookies" className="hover:text-white">
              {t("site.cookies.policyLink")}
            </Link>
            <button
              type="button"
              onClick={openCookieSettings}
              className="hover:text-white"
            >
              {t("site.cookies.settingsLink")}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
