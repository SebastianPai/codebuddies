"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { AUTO_LANG_KEY, useLanguage } from "@/i18n/LanguageContext";

// Aviso de una sola vez cuando el idioma salió del navegador y no de una
// elección: deja volver a español con un toque. Queda debajo del aviso de
// cookies (z-index) y aparece cuando este se responde.
const TEXT: Record<string, { shown: string; close: string }> = {
  "en-us": { shown: "Showing the site in English.", close: "Close" },
  de: { shown: "Die Seite wird auf Deutsch angezeigt.", close: "Schließen" },
};

export default function LanguageNotice() {
  const language = useLanguage();
  const pathname = usePathname();
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    try {
      setAuto(localStorage.getItem(AUTO_LANG_KEY) === "1");
    } catch {
      // Sin localStorage no hay idioma detectado que avisar.
    }
  }, []);

  const text = language ? TEXT[language.lang] : undefined;
  // En los ejercicios la parte de abajo es del teclado y los botones.
  if (!auto || !language || !text || pathname.startsWith("/learn/")) return null;

  const dismiss = () => {
    try {
      localStorage.removeItem(AUTO_LANG_KEY);
    } catch {
      // Nada que limpiar.
    }
    setAuto(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] px-4 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.4)] text-sm text-[rgb(var(--text))]">
      <span className="min-w-0">{text.shown}</span>
      <button
        type="button"
        lang="es"
        onClick={() => {
          language.changeLanguage("es");
          setAuto(false);
        }}
        className="shrink-0 font-bold text-[rgb(var(--primary))] underline underline-offset-2"
      >
        Ver en español
      </button>
      <button type="button" aria-label={text.close} onClick={dismiss} className="shrink-0 p-1.5 text-[rgb(var(--secondary-text))]">
        <X size={16} />
      </button>
    </div>
  );
}
