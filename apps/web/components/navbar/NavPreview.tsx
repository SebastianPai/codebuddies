"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/shared/api/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { useTranslation } from "@/i18n/useTranslation";
import { codeStudioLink, type CodeStudioView } from "@/features/codestudio/use-codestudio-summary";
import { curateCourses, firstLessonHref, type HomeCourse } from "@/features/home/course-meta";

export type NavPreviewKind = "courses" | "studio";

// Vista previa al pasar el mouse por un link del navbar (idea de red.org):
// a la izquierda los destinos, a la derecha una tarjeta destacada.

// Los cursos se piden una sola vez por idioma, recién al abrir el panel.
const courseCache = new Map<string, Promise<HomeCourse[]>>();
function loadCourses(lang: string) {
  let promise = courseCache.get(lang);
  if (!promise) {
    promise = api
      .get<HomeCourse[]>("/courses")
      .then((data) => (Array.isArray(data) ? data : []))
      .catch(() => {
        courseCache.delete(lang);
        return [];
      });
    courseCache.set(lang, promise);
  }
  return promise;
}

const LABEL = "mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[rgb(var(--secondary-text))]";
const ROW =
  "block rounded-lg px-2 py-1.5 -mx-2 transition-colors hover:bg-[rgb(var(--text)/0.06)] focus-visible:bg-[rgb(var(--text)/0.06)] focus-visible:outline-none";

function CoursesPreview() {
  const t = useTranslation();
  const lang = useLanguage()?.lang ?? "es";
  const [result, setResult] = useState<{ lang: string; courses: HomeCourse[] } | null>(null);

  useEffect(() => {
    let alive = true;
    loadCourses(lang).then((courses) => {
      if (alive) setResult({ lang, courses });
    });
    return () => {
      alive = false;
    };
  }, [lang]);

  const courses = result?.lang === lang ? curateCourses(result.courses, 4) : null;
  const tryHref = courses?.[0] ? firstLessonHref(courses[0]) : null;

  return (
    <div className="grid grid-cols-[1fr_15rem] gap-3">
      <div className="p-3">
        <p className={LABEL}>{t("navbar.previewCoursesLabel")}</p>
        {courses === null ? (
          <ul aria-label={t("navbar.previewLoading")} className="space-y-3 py-1">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-9 animate-pulse rounded-lg bg-[rgb(var(--text)/0.06)]" />
            ))}
          </ul>
        ) : (
          <ul className="space-y-0.5">
            {courses.map((course) => (
              <li key={course.id}>
                <Link href={`/courses/${course.id}`} className={ROW}>
                  <span className="block text-sm font-semibold leading-snug text-[rgb(var(--text))]">{course.title}</span>
                  <span className="block text-xs text-[rgb(var(--secondary-text))]">
                    {t("navbar.previewLessons", { count: course.lessons?.length ?? 0 })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/courses"
          className="mt-3 inline-block text-sm font-bold text-[rgb(var(--text))] underline decoration-[rgb(var(--text)/0.3)] underline-offset-4 hover:decoration-[rgb(var(--text))]"
        >
          {t("navbar.previewAllCourses")}
        </Link>
      </div>

      <Link
        href={tryHref ?? "/courses"}
        className="flex flex-col justify-between rounded-xl bg-[rgb(var(--primary))] p-5 text-[rgb(var(--button-text))] transition-[filter] hover:brightness-105"
      >
        <span className="text-balance text-2xl font-extrabold leading-tight tracking-tight">
          {t("navbar.previewTryTitle")}
        </span>
        {/* Una primera línea real de los cursos, en el idioma del visitante. */}
        <code className="my-5 block rounded-lg bg-black/80 px-3 py-2.5 font-mono text-[13px] text-white">
          {t("navbar.previewTryCode")}
        </code>
        <span className="text-sm font-semibold leading-snug opacity-85">{t("navbar.previewTryText")}</span>
      </Link>
    </div>
  );
}

const STUDIO_LINKS: Array<{ view: CodeStudioView; key: string }> = [
  { view: "guide", key: "navbar.studioGuide" },
  { view: "tree", key: "navbar.studioTree" },
  { view: "team", key: "navbar.studioTeam" },
  { view: "bugs", key: "navbar.studioBugs" },
];

function StudioPreview() {
  const t = useTranslation();
  return (
    <div className="grid grid-cols-[1fr_17rem] gap-3">
      <div className="p-3">
        <p className={LABEL}>{t("navbar.previewStudioLabel")}</p>
        <ul className="space-y-0.5">
          {STUDIO_LINKS.map((item) => (
            <li key={item.view}>
              <a href={codeStudioLink(item.view)} className={`${ROW} text-sm font-semibold text-[rgb(var(--text))]`}>
                {t(item.key)}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <a
        href={codeStudioLink("guide")}
        className="group flex flex-col overflow-hidden rounded-xl bg-[#0f1219] text-white ring-1 ring-white/10"
      >
        <span className="relative block aspect-[960/492] overflow-hidden bg-white">
          <Image
            src="/home/studio-start-poster.webp"
            alt=""
            fill
            sizes="272px"
            className="object-cover object-left-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </span>
        <span className="flex flex-1 flex-col justify-between gap-3 p-4">
          <span className="text-sm font-semibold leading-snug text-white/85">{t("navbar.previewStudioTitle")}</span>
          <span className="text-sm font-bold text-[rgb(var(--primary))]">{t("navbar.previewStudioCta")}</span>
        </span>
      </a>
    </div>
  );
}

export function NavPreviewPanel({ kind }: { kind: NavPreviewKind }) {
  return kind === "courses" ? <CoursesPreview /> : <StudioPreview />;
}
