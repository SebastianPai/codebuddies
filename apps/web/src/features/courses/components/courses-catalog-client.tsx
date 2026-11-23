"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { Zap, RotateCw, BookOpen, Search } from "lucide-react";
import { CourseCover } from "./course-cover";
import { api } from "../../../../utils/api";
import { useTranslation } from "../../../i18n/useTranslation";
import { ErrorState } from "@/shared/ui";
import { useApiLang } from "@/shared/hooks/use-api-lang";
import { AppIcon } from "../../../../components/AppIcon";
import { CourseLanguagePill } from "./course-language";

const difficultyKeyMap: Record<string, string> = {
  Todas: "site.difficultyAll",
  Principiante: "site.difficultyBeginner",
  Intermedio: "site.difficultyIntermediate",
  Avanzado: "site.difficultyAdvanced",
};

function difficultyLabelKey(value: string) {
  return difficultyKeyMap[value] ?? value;
}

export interface CourseCategory {
  id: string;
  slug: string;
  name: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  imageUrl?: string;
  isNew?: boolean;
  isPopular?: boolean;
  freeLimit?: number | null;
  xpTotal?: number | null;
  lessons?: unknown[];
  categories?: CourseCategory[];
  languages?: string[];
}

// La API manda la dificultad como enum (EASY/MEDIUM/HARD); el filtro y la
// etiqueta usan los nombres en español. Sin esta conversión el filtro por
// dificultad nunca coincidía con ningún curso.
const DIFFICULTY_FROM_API: Record<string, string> = {
  EASY: "Principiante",
  MEDIUM: "Intermedio",
  HARD: "Avanzado",
};
export function normalizeDifficulty(value: string) {
  return DIFFICULTY_FROM_API[String(value).toUpperCase()] ?? value;
}

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const t = useTranslation();
  const level = normalizeDifficulty(difficulty);
  // Texto claro sobre fondo oscuro translúcido: legible sobre cualquier portada.
  const dot = {
    Principiante: "bg-emerald-400",
    Intermedio: "bg-amber-400",
    Avanzado: "bg-rose-400",
  }[level] ?? "bg-slate-300";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {t(difficultyLabelKey(level))}
    </span>
  );
}

const CHIP = "rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm";

function CourseCard({ course }: { course: Course }) {
  const t = useTranslation();
  const lessons = Array.isArray(course.lessons) ? course.lessons.length : 0;
  const free = lessons > 0 && typeof course.freeLimit === "number" && course.freeLimit >= lessons;
  return (
    <Link
      href={`/courses/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[rgb(var(--border)/0.7)] bg-[rgb(var(--card))] transition-colors duration-200 hover:border-[rgb(var(--text)/0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))]"
    >
      <div className="relative aspect-video overflow-hidden bg-black">
        <CourseCover title={course.title} imageUrl={course.imageUrl} zoomOnHover />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <DifficultyBadge difficulty={course.difficulty} />
          <div className="flex flex-wrap justify-end gap-1.5">
            {free && <span className={CHIP}>{t("site.courseCardFree")}</span>}
            {course.isNew && <span className={CHIP}>{t("site.newBadge")}</span>}
            {course.isPopular && <span className={CHIP}>{t("site.popularBadge")}</span>}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="line-clamp-2 text-xl font-bold leading-7 text-[rgb(var(--text))] decoration-[rgb(var(--text)/0.4)] underline-offset-4 group-hover:underline">
          {course.title}
        </h3>

        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[rgb(var(--secondary-text))]">
          {course.description}
        </p>

        {((course.categories && course.categories.length > 0) || course.languages) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {course.categories?.map((category) => (
              <span
                key={category.id}
                className="rounded-full border border-[rgb(var(--border))] px-2.5 py-0.5 text-xs font-semibold text-[rgb(var(--secondary-text))]"
              >
                {category.name}
              </span>
            ))}
            <CourseLanguagePill languages={course.languages} />
          </div>
        )}

        {/* Lo de abajo queda siempre en el mismo lugar, aunque cambie el largo del texto. */}
        <div className="mt-auto flex items-center gap-4 pt-6 text-sm font-semibold text-[rgb(var(--secondary-text))]">
          {lessons > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen size={16} aria-hidden />
              {lessons === 1 ? t("site.courseCardLesson") : t("site.courseCardLessons", { count: lessons })}
            </span>
          )}
          {typeof course.xpTotal === "number" && course.xpTotal > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <AppIcon slot="ICON_XP" size={16} fallback={<Zap size={16} aria-hidden />} />
              {/* Sin toLocaleString: el servidor y el navegador formatean distinto y rompía la hidratación. */}
              {course.xpTotal} XP
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

interface CoursesCatalogClientProps {
  initialCourses: Course[];
  initialCategories: CourseCategory[];
}

// El catálogo agrupaba cursos por "Module", un concepto que en la práctica
// quedó sin usar (todos los cursos reales tienen moduleId null, así que la
// página nunca mostraba nada). Se reemplazó por CourseCategory (NF6/NF7),
// que sí tiene datos y admin UI — acá se filtra sobre una grilla plana en
// vez de repetir secciones por cada categoría (un curso puede tener varias
// categorías a la vez, así que "agrupar" duplicaría tarjetas).
export function CoursesCatalogClient({
  initialCourses,
  initialCategories,
}: CoursesCatalogClientProps) {
  const t = useTranslation();
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [difficulty, setDifficulty] = useState("Todas");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [categories, setCategories] = useState<CourseCategory[]>(initialCategories);

  const searchRef = useRef<HTMLInputElement>(null);
  const difficulties = ["Todas", "Principiante", "Intermedio", "Avanzado"];

  const apiLang = useApiLang();
  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await api.get<Course[]>(`/courses?lang=${apiLang}`);
      setCourses(data);
    } catch (err) {
      console.error(err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [apiLang]);

  // El catálogo ya llega server-rendered en español (ver page.tsx). Se vuelve a
  // pedir si ese fetch no trajo nada (API caída durante el build/ISR), si el
  // usuario usa otro idioma (títulos y descripciones traducidos) o al
  // presionar "reintentar".
  useEffect(() => {
    if (initialCourses.length === 0 || apiLang !== "es") fetchCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiLang]);

  useEffect(() => {
    if (initialCategories.length === 0) {
      api
        .get<CourseCategory[]>("/course-categories")
        .then(setCategories)
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const filtered = useMemo(() => {
    const text = searchTerm.toLowerCase();
    return courses.filter(
      (c) =>
        (!text ||
          c.title.toLowerCase().includes(text) ||
          c.description.toLowerCase().includes(text)) &&
        (difficulty === "Todas" ||
          normalizeDifficulty(c.difficulty).toLowerCase() === difficulty.toLowerCase()) &&
        (categoryFilter === "Todas" ||
          c.categories?.some((category) => category.id === categoryFilter)),
    );
  }, [courses, searchTerm, difficulty, categoryFilter]);

  const clearFilters = () => {
    setSearchTerm("");
    setDifficulty("Todas");
    setCategoryFilter("Todas");
  };

  if (loading && courses.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[rgb(var(--background))] text-[rgb(var(--secondary-text))]">
        <p role="status">{t("site.coursesLoadingBoot")}</p>
      </div>
    );
  }

  if (loadError && courses.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[rgb(var(--background))] px-6 text-center">
        <ErrorState message={t("common.unexpectedError")} />
        <button
          onClick={fetchCourses}
          className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 py-3 font-bold text-[rgb(var(--button-text))]"
        >
          <RotateCw size={16} /> {t("common.refresh")}
        </button>
      </div>
    );
  }

  // Sobrio, en el mismo lenguaje que la portada. Antes: "ELIGE TU CAMINO
  // HACKER", un buscador que imitaba una terminal (con botones de ventana que
  // no hacían nada y "search_protocol_v1.1") y "404" cuando no había resultados.
  return (
    <div className="min-h-screen bg-[rgb(var(--background))] text-[rgb(var(--text))]">
      <header className="pb-8 pt-10">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-5xl font-extrabold tracking-tight md:text-6xl">{t("site.coursesHeroTitle1")}</h1>
            <p className="mt-3 max-w-xl text-lg text-[rgb(var(--secondary-text))]">{t("site.coursesHeroSubtitle")}</p>
          </div>
          <Link
            href="/paths"
            className="shrink-0 text-sm font-bold underline decoration-[rgb(var(--text)/0.3)] underline-offset-4 hover:decoration-[rgb(var(--text))]"
          >
            {t("site.pathsLabel")}
          </Link>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-y border-[rgb(var(--border)/0.7)] py-4 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">{t("site.startSearchButton")}</span>
            <Search
              size={18}
              aria-hidden
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[rgb(var(--secondary-text))]"
            />
            <input
              ref={searchRef}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("site.searchQueryPlaceholder")}
              className="w-full rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--card))] py-2.5 pl-11 pr-4 text-sm text-[rgb(var(--text))] placeholder:text-[rgb(var(--secondary-text))] focus:border-[rgb(var(--text)/0.5)] focus:outline-none"
            />
          </label>

          <div role="group" aria-label={t("site.filtersLabel")} className="flex flex-wrap gap-1.5">
            {difficulties.map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                aria-pressed={difficulty === d}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  difficulty === d
                    ? "bg-[rgb(var(--text))] text-[rgb(var(--background))]"
                    : "text-[rgb(var(--secondary-text))] hover:bg-[rgb(var(--text)/0.08)] hover:text-[rgb(var(--text))]"
                }`}
              >
                {t(difficultyLabelKey(d))}
              </button>
            ))}
          </div>

          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t("site.allCategoriesOption")}
              className="rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--card))] px-4 py-2.5 text-sm text-[rgb(var(--text))]"
            >
              <option value="Todas">{t("site.allCategoriesOption")}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <div className="pb-24">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[rgb(var(--border))] px-6 py-20 text-center">
            <p className="text-2xl font-bold">{t("site.notFoundTitle")}</p>
            <p className="mt-2 text-[rgb(var(--secondary-text))]">{t("site.noMissionsMatchSearch")}</p>
            <button
              onClick={clearFilters}
              className="mt-6 text-sm font-bold underline decoration-[rgb(var(--text)/0.3)] underline-offset-4 hover:decoration-[rgb(var(--text))]"
            >
              {t("site.restartSearchButton")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
