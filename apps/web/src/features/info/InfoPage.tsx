"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { SUPPORT_EMAIL } from "@/config/site";

export type InfoLang = "es" | "en" | "de";

export interface InfoSection {
  title: string;
  paragraphs?: string[];
  list?: string[];
}

export interface InfoDoc {
  title: string;
  summary: string;
  sections: InfoSection[];
}

export type InfoDocSet = Record<InfoLang, InfoDoc>;

const UI: Record<InfoLang, { write: string; links: Array<[string, string]> }> = {
  es: {
    write: "Escríbenos a",
    links: [["/courses", "Ver cursos"], ["/about", "Sobre CodeBuddies"], ["/contact", "Contacto"], ["/terms", "Términos"], ["/privacy", "Privacidad"], ["/refund-policy", "Reembolsos"]],
  },
  en: {
    write: "Write to us at",
    links: [["/courses", "Browse courses"], ["/about", "About CodeBuddies"], ["/contact", "Contact"], ["/terms", "Terms"], ["/privacy", "Privacy"], ["/refund-policy", "Refunds"]],
  },
  de: {
    write: "Schreib uns an",
    links: [["/courses", "Kurse ansehen"], ["/about", "Über CodeBuddies"], ["/contact", "Kontakt"], ["/terms", "AGB"], ["/privacy", "Datenschutz"], ["/refund-policy", "Rückerstattung"]],
  },
};

function toInfoLang(lang: string | undefined): InfoLang {
  if (lang === "de") return "de";
  if (lang?.startsWith("en")) return "en";
  return "es";
}

// Páginas institucionales (Sobre nosotros, Contacto) en el idioma de la
// interfaz. En el servidor salen en español, así quedan completas en el HTML.
export function InfoPage({ docs, currentHref }: { docs: InfoDocSet; currentHref: string }) {
  const language = useLanguage();
  const l = toInfoLang(language?.lang);
  const doc = docs[l];
  const ui = UI[l];

  return (
    <article className="mx-auto max-w-3xl py-8 text-[rgb(var(--secondary-text))] sm:py-12">
      <header className="border-b border-[rgb(var(--border))] pb-8">
        <h1 className="text-4xl font-black text-[rgb(var(--text))] sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 text-base leading-7">{doc.summary}</p>
      </header>

      <div className="mt-8 space-y-10">
        {doc.sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-black text-[rgb(var(--text))]">{section.title}</h2>
            {section.paragraphs?.map((p) => (
              <p key={p} className="mt-3 leading-7">{p}</p>
            ))}
            {section.list && (
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <p className="mt-10 flex flex-wrap items-center gap-2 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-4">
        <Mail size={18} className="text-[rgb(var(--primary))]" aria-hidden="true" />
        {ui.write}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[rgb(var(--primary))] underline">
          {SUPPORT_EMAIL}
        </a>
      </p>

      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {ui.links
          .filter(([href]) => href !== currentHref)
          .map(([href, label]) => (
            <Link key={href} href={href} className="underline hover:text-[rgb(var(--primary))]">
              {label}
            </Link>
          ))}
      </nav>
    </article>
  );
}
