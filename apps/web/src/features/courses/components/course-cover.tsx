"use client";

import { CachedImage } from "@/shared/ui";
import { courseTech, TECH_LABEL, type CourseTech } from "@/features/home/course-meta";

// Portada de un curso. Si no tiene imagen, se arma con el color del lenguaje
// y una línea de código (antes era una foto de stock bajada de Unsplash).
const TECH_COVER: Record<CourseTech, { bg: string; ink: string; snippet: string }> = {
  python: { bg: "#13263d", ink: "#ffd43b", snippet: 'print("Hola")' },
  javascript: { bg: "#23220f", ink: "#f7df1e", snippet: "const app = () => {}" },
  web: { bg: "#2a1610", ink: "#f16529", snippet: "<main>…</main>" },
  code: { bg: "#151b26", ink: "#93c5fd", snippet: "{ }" },
};

export function CourseCover({
  title,
  imageUrl,
  zoomOnHover = false,
  large = false,
}: {
  title: string;
  imageUrl?: string | null;
  zoomOnHover?: boolean;
  large?: boolean;
}) {
  if (imageUrl) {
    return (
      <CachedImage
        src={imageUrl}
        alt=""
        className={`h-full w-full object-cover ${zoomOnHover ? "transition-transform duration-500 group-hover:scale-[1.03]" : ""}`}
      />
    );
  }
  const tech = courseTech(title);
  const cover = TECH_COVER[tech];
  return (
    <div
      aria-hidden="true"
      className={`flex h-full w-full items-end justify-between gap-3 ${large ? "p-7" : "p-5"}`}
      style={{ backgroundColor: cover.bg, color: cover.ink }}
    >
      <span className={`font-extrabold leading-none tracking-tight ${large ? "text-5xl" : "text-3xl"}`}>
        {TECH_LABEL[tech]}
      </span>
      <code className={`rounded-md bg-black/25 px-2 py-1 font-mono opacity-90 ${large ? "text-sm" : "text-xs"}`}>
        {cover.snippet}
      </code>
    </div>
  );
}
