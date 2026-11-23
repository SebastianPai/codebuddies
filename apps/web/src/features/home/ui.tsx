"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";

// Piezas compartidas por las secciones de la portada. Las fuentes llegan como
// variables CSS desde app/(landing)/layout.tsx (next/font, sin dependencias).
export const DISPLAY = "[font-family:var(--font-home-display),system-ui,sans-serif]";
export const PIXEL = "[font-family:var(--font-home-pixel),ui-monospace,monospace]";
export const CONTAINER = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
// Estilo red.org: titulares en mayúscula, cursiva condensada muy pesada.
export const IMPACT =
  "[font-family:var(--font-home-impact),var(--font-home-display),system-ui,sans-serif] italic font-black uppercase";

// Lo que va entre paréntesis en un titular se pinta del color principal y
// conserva los paréntesis, como "(NOW)" en red.org: "Aprende (practicando)".
export function withAccent(text: string): ReactNode {
  const parts = text.split(/(\([^)]+\))/g).filter(Boolean);
  return parts.map((part, index) =>
    /^\(.+\)$/.test(part) ? (
      <span key={index} data-accent="" className="text-[rgb(var(--primary))]">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

// Antes cada bloque entraba con un fundido desde abajo al hacer scroll: es
// la animación por defecto de casi todas las landings genéricas. Ahora el
// contenido está ahí, sin coreografía; el movimiento lo ponen los clips.
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return <div className={className}>{children}</div>;
}

// Etiqueta monoespaciada en píldora ("THE MODEL" en red.org).
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={`inline-flex items-center rounded-md bg-[rgb(var(--text)/0.08)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[rgb(var(--text)/0.85)] ${className}`}
    >
      {children}
    </p>
  );
}

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`${IMPACT} mt-4 text-balance text-5xl leading-[0.92] tracking-[-0.01em] sm:text-6xl ${className}`}>
      {typeof children === "string" ? withAccent(children) : children}
    </h2>
  );
}

// Cinta gigante que se desliza sin fin (idea de red.org), con líneas de
// código reales de los cursos, alternando contorno y relleno. Solo CSS: no pesa
// nada y se detiene con "reducir movimiento".
export function Marquee({ words, className = "" }: { words: string[]; className?: string }) {
  const row = (hidden: boolean) => (
    <div aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {words.map((word, index) => (
        <span key={`${word}-${index}`} className="flex items-center">
          <span
            className={`whitespace-nowrap px-8 font-mono text-[clamp(2.25rem,6.5vw,5.5rem)] font-bold leading-none tracking-[-0.04em] ${
              index % 2 === 0
                ? "text-transparent [-webkit-text-stroke:2px_rgb(var(--text)/0.45)]"
                : "text-[rgb(var(--text))]"
            }`}
          >
            {word}
          </span>
          <span aria-hidden="true" className="h-3 w-3 shrink-0 rotate-45 bg-[rgb(var(--text)/0.25)]" />
        </span>
      ))}
    </div>
  );
  return (
    <div className={`relative flex overflow-hidden border-b border-[rgb(var(--border)/0.6)] py-6 ${className}`}>
      <style>{`@keyframes home-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@media (prefers-reduced-motion: reduce) { .home-marquee-track { animation: none !important; } }`}</style>
      <p className="sr-only">{words.join(". ")}</p>
      <div className="home-marquee-track flex w-max" style={{ animation: "home-marquee 38s linear infinite" }}>
        {row(true)}
        {row(true)}
      </div>
    </div>
  );
}

const BUTTON_BASE =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-bold transition-[filter,background-color,color,border-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))] active:translate-y-px";

export function PrimaryButton({
  href,
  children,
  external = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  external?: boolean;
  className?: string;
}) {
  const classes = `${BUTTON_BASE} bg-[rgb(var(--primary))] text-[rgb(var(--button-text))] hover:brightness-110 ${className}`;
  const content = children;
  return external ? (
    <a href={href} className={classes}>
      {content}
    </a>
  ) : (
    <Link href={href} className={classes}>
      {content}
    </Link>
  );
}

export function SecondaryButton({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`${BUTTON_BASE} border border-[rgb(var(--border))] text-[rgb(var(--text))] hover:border-[rgb(var(--text)/0.6)] ${className}`}
    >
      {children}
    </Link>
  );
}

// Etiqueta "captura real" que acompaña a las imágenes del producto.
export function RealCaption({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-center gap-2 text-xs font-medium text-[rgb(var(--secondary-text))] ${className}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--text)/0.4)]" />
      {children}
    </p>
  );
}
