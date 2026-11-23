"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  FlaskConical,
  Gift,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";

import { api } from "@/shared/api";
import { CurrencyIcon, ErrorState, Loader } from "@/shared/ui";
import { classNames } from "@/shared/utils/class-names";
import { useTranslation } from "@/i18n/useTranslation";
import { useApiLang } from "@/shared/hooks/use-api-lang";
import { useInitialData } from "@/features/courses/initial-data-context";
import {
  CalloutBlock,
  LessonContentRenderer,
  normalizeLessonContent,
  SignupToSave,
  isGuestDone,
  isLessonReadLocally,
} from "@/features/academy";
import { useAuth } from "@/shared/hooks/use-auth";
import { useReward } from "../../../../../../contexts/RewardContext";
import { exercisePath, lessonPath } from "@/shared/utils/exercise-path";
import { trackEvent } from "../../../../../../components/analytics/events";
import { AppIcon } from "../../../../../../components/AppIcon";

interface LessonExercise {
  id: string;
  type: string;
}

interface LessonResponse {
  id: string;
  courseId: string;
  order: number;
  type: string;
  title: string | null;
  description: string | null;
  content: unknown;
  locked: boolean;
  lockedReason?: "premium" | "progression" | null;
  experience?: number;
  coins?: number;
  exercises?: LessonExercise[];
  course?: { title?: string | null; experience?: number; coins?: number };
}

interface SidebarExercise {
  id: string;
  title: string | null;
  type: string;
  order: number;
  locked?: boolean;
  completed?: boolean;
}

interface SidebarLesson {
  id: string;
  order: number;
  title: string | null;
  locked?: boolean;
  lockedReason?: "premium" | "progression" | null;
  theoryCompleted?: boolean;
  exercises?: SidebarExercise[];
}

interface CourseResponse {
  id: string;
  title: string | null;
  module?: { id?: string; title: string | null };
  lessons?: SidebarLesson[];
}

export default function LessonTheoryPage() {
  const { id: courseId, lessonId } = useParams<{
    id: string;
    lessonId: string;
  }>();
  const t = useTranslation();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { showReward } = useReward();
  const apiLang = useApiLang();

  const initial = useInitialData<{ lesson: LessonResponse | null; course: CourseResponse | null }>();
  const [lesson, setLesson] = useState<LessonResponse | null>(initial?.lesson ?? null);
  const [course, setCourse] = useState<CourseResponse | null>(initial?.course ?? null);
  // Teoría marcada como leída en esta visita (antes de recargar el curso).
  const [theoryJustDone, setTheoryJustDone] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [completing, setCompleting] = useState(false);

  // El idioma arranca en "es" y cambia al guardado al hidratar: salen dos
  // pedidos (?lang=es y ?lang=en) y si el de español llegaba último pisaba
  // la lección traducida. Solo se usa la respuesta del pedido más reciente.
  const requestRef = useRef(0);
  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoadError(false);
    try {
      const [lessonData, courseData] = await Promise.all([
        api.get<LessonResponse>(`/lessons/${lessonId}?lang=${apiLang}`),
        api
          .get<CourseResponse>(`/courses/${courseId}?lang=${apiLang}`)
          .catch(() => null),
      ]);
      if (requestId !== requestRef.current) return;
      setLesson(lessonData);
      setCourse(courseData);
    } catch {
      if (requestId !== requestRef.current) return;
      setLoadError(true);
      return;
    }

  }, [courseId, lessonId, apiLang]);

  useEffect(() => {
    setTheoryJustDone(false);
    void load();
    // `isAuthenticated` cambia cuando termina de hidratar la sesión: recarga
    // para traer el estado de progreso del usuario (viene en /courses/:id).
  }, [load, isAuthenticated]);

  const doc = useMemo(
    () => normalizeLessonContent(lesson?.content),
    [lesson?.content],
  );

  const sidebarLessons = useMemo<SidebarLesson[]>(() => {
    if (course?.lessons?.length) {
      const sorted = [...course.lessons].sort((a, b) => a.order - b.order);
      // Sin cuenta (primera lección): lo resuelto vive en este navegador.
      if (isAuthenticated) return sorted;
      return sorted.map((item) => ({
        ...item,
        theoryCompleted: item.theoryCompleted || isLessonReadLocally(item.id),
        exercises: item.exercises?.map((ex) => ({ ...ex, completed: ex.completed || isGuestDone(ex.id) })),
      }));
    }
    if (lesson) {
      return [
        { id: lesson.id, order: lesson.order, title: lesson.title },
      ];
    }
    return [];
  }, [course?.lessons, lesson, isAuthenticated]);

  // Una lección está completa con la teoría leída + todos sus ejercicios
  // calificables (LIVE es placeholder y no cuenta) — mismo criterio que el
  // candado de progresión del backend.
  const isLessonDone = useCallback(
    (item: SidebarLesson) =>
      Boolean(item.theoryCompleted || (item.id === lessonId && theoryJustDone)) &&
      (item.exercises ?? [])
        .filter((ex) => ex.type !== "LIVE")
        .every((ex) => ex.completed),
    [lessonId, theoryJustDone],
  );

  const currentIndex = sidebarLessons.findIndex((item) => item.id === lessonId);
  const currentLesson = currentIndex >= 0 ? sidebarLessons[currentIndex] : null;
  const totalLessons = sidebarLessons.length;
  const completedCount = sidebarLessons.filter(isLessonDone).length;
  const isCompleted = Boolean(currentLesson?.theoryCompleted) || theoryJustDone;
  const lessonExercises = currentLesson?.exercises ?? [];
  const gradableExercises = lessonExercises.filter((ex) => ex.type !== "LIVE");
  const exercisesDone = gradableExercises.filter((ex) => ex.completed).length;
  const nextLesson =
    currentIndex >= 0 ? (sidebarLessons[currentIndex + 1] ?? null) : null;

  // Gate estilo "términos y condiciones": el botón de continuar se habilita
  // cuando el contenido se leyó hasta el final (centinela + observer). Una
  // vez visto queda marcado por lección en localStorage.
  const endRef = useRef<HTMLDivElement | null>(null);
  const [reachedEnd, setReachedEnd] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(`cb:lesson-read:${lessonId}`) === "1";
    } catch {
      /* noop */
    }
    setReachedEnd(seen);
  }, [lessonId]);

  useEffect(() => {
    // Ya completada, o sin nada que leer -> no gatear.
    if (isCompleted || (lesson && doc.blocks.length === 0)) setReachedEnd(true);
  }, [isCompleted, lesson, doc.blocks.length]);

  useEffect(() => {
    const el = endRef.current;
    if (!el || reachedEnd) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReachedEnd(true);
          try {
            localStorage.setItem(`cb:lesson-read:${lessonId}`, "1");
          } catch {
            /* noop */
          }
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reachedEnd, lessonId, doc.blocks.length]);

  // Sin cuenta no se registra la teoría en el servidor: leerla hasta el final
  // alcanza para abrir los ejercicios de la primera lección.
  useEffect(() => {
    if (!isAuthenticated && reachedEnd && lesson && !lesson.locked && doc.blocks.length > 0) setTheoryJustDone(true);
  }, [isAuthenticated, reachedEnd, lesson, doc.blocks.length]);

  const xp = lesson?.experience ?? lesson?.course?.experience ?? 50;
  const coins = lesson?.coins ?? lesson?.course?.coins ?? 1;

  // Siguiente paso real: el primer ejercicio pendiente de esta lección; si
  // ya están todos, la teoría de la lección siguiente; si no queda nada, el
  // curso.
  const firstExercise =
    gradableExercises.find((ex) => !ex.completed) ??
    (lessonExercises.length === 0 ? lesson?.exercises?.[0] : undefined) ??
    null;
  const nextHref = firstExercise
    ? exercisePath(firstExercise.id, firstExercise.type)
    : nextLesson
      ? lessonPath(courseId, nextLesson.id)
      : `/courses/${courseId}`;
  const continueLabel = firstExercise
    ? t("site.academyLesson.continueToExercises")
    : nextLesson
      ? t("site.academyLesson.nextLesson")
      : t("site.academyLesson.backToCourse");

  const isAdmin = user?.role === "ADMIN";
  const [adminBusy, setAdminBusy] = useState<string | null>(null);

  const runAdminAction = useCallback(
    async (
      key: string,
      request: () => Promise<{ xpAdded?: number; coinsAdded?: number }>,
    ) => {
      setAdminBusy(key);
      try {
        const result = await request();
        if (result?.xpAdded || result?.coinsAdded) {
          showReward({
            xp: result.xpAdded ?? 0,
            coins: result.coinsAdded ?? 0,
          });
        }
        await load();
      } catch {
        // herramienta de test: si falla, no romper la página
      } finally {
        setAdminBusy(null);
      }
    },
    [load, showReward],
  );

  const handleContinue = useCallback(async () => {
    if (isAuthenticated && lesson && !lesson.locked && !isCompleted) {
      setCompleting(true);
      try {
        const result = await api.post<{
          alreadyCompleted?: boolean;
          xpAdded?: number;
          coinsAdded?: number;
        }>("/progress", { lessonId });
        setTheoryJustDone(true);
        if (!result.alreadyCompleted) {
          trackEvent("lesson_complete", { course_id: courseId, lesson_id: lessonId });
        }
        if (!result.alreadyCompleted && (result.xpAdded || result.coinsAdded)) {
          showReward({
            xp: result.xpAdded ?? 0,
            coins: result.coinsAdded ?? 0,
          });
        }
      } catch {
        // no bloquear la navegación si el registro de progreso falla
      } finally {
        setCompleting(false);
      }
    }
    router.push(nextHref);
  }, [
    isAuthenticated,
    lesson,
    isCompleted,
    lessonId,
    nextHref,
    router,
    showReward,
  ]);

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
        <ErrorState message={t("courseDetail.loadError")} />
        <button
          onClick={() => void load()}
          className="rounded-lg bg-[rgb(var(--button))] px-6 py-3 text-sm font-bold uppercase tracking-wide text-[rgb(var(--button-text))] transition hover:brightness-110"
        >
          {t("common.refresh")}
        </button>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader label={t("courseDetail.loading")} size={28} />
      </div>
    );
  }

  const progressPercent = totalLessons
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

  const sidebar = (
    <nav className="space-y-4">
      <Link
        href={`/courses/${courseId}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-[rgb(var(--secondary-text))] transition hover:text-[rgb(var(--text))]"
      >
        <ArrowLeft size={15} />
        {t("site.academyLesson.backToModule")}
      </Link>

      <div className="rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-4">
        {course?.module?.title && (
          <p className="text-[0.7rem] font-bold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
            {course.module.title}
          </p>
        )}
        <p className="mt-1 flex items-center gap-2 text-sm font-bold text-[rgb(var(--text))]">
          <BookOpen size={15} className="text-[rgb(var(--primary))]" />
          {course?.title ?? lesson.course?.title ?? t("courseDetail.lessonFallback")}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[rgb(var(--border))]">
          <div
            className="h-full rounded-full bg-[rgb(var(--primary))] transition-all duration-500"
            style={{ width: `${Math.max(progressPercent, completedCount > 0 ? 6 : 0)}%` }}
          />
        </div>
        <p className="mt-1.5 text-[0.7rem] text-[rgb(var(--secondary-text))]">
          {t("site.academyLesson.lessonProgress", {
            done: completedCount,
            total: totalLessons,
          })}
        </p>
      </div>

      <ol className="space-y-1">
        {sidebarLessons.map((item) => {
          const done = isLessonDone(item);
          const active = item.id === lessonId;
          const rowClass = classNames(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
            active
              ? "bg-[rgb(var(--primary)/0.12)] font-semibold text-[rgb(var(--text))] ring-1 ring-[rgb(var(--primary)/0.5)]"
              : item.locked
                ? "text-[rgb(var(--disabled))] cursor-not-allowed"
                : "text-[rgb(var(--secondary-text))] hover:bg-[rgb(var(--border)/0.4)] hover:text-[rgb(var(--text))]",
          );
          const inner = (
            <>
              {item.locked ? (
                <Lock size={15} className="shrink-0 text-[rgb(var(--disabled))]" />
              ) : done ? (
                <CheckCircle2
                  size={15}
                  className="shrink-0 text-[rgb(var(--success))]"
                />
              ) : (
                <Circle
                  size={15}
                  className={classNames(
                    "shrink-0",
                    active
                      ? "text-[rgb(var(--primary))]"
                      : "text-[rgb(var(--border))]",
                  )}
                />
              )}
              <span className="tabular-nums text-[0.7rem] text-[rgb(var(--secondary-text))]">
                {String(item.order).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {item.title ?? t("courseDetail.lessonFallback")}
              </span>
            </>
          );
          return (
            <li key={item.id}>
              {item.locked ? (
                <div
                  className={rowClass}
                  title={t("site.academyLesson.lockedProgressionTitle")}
                  aria-disabled
                >
                  {inner}
                </div>
              ) : (
                <Link
                  href={`/courses/${courseId}/lessons/${item.id}`}
                  aria-current={active ? "page" : undefined}
                  className={rowClass}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );

  return (
    <div className="grid gap-6 pt-4 lg:grid-cols-[248px_minmax(0,1fr)_296px] xl:gap-8">
      {/* Sidebar de navegación del curso */}
      <aside className="hidden lg:block">
        <div className="sticky top-28">{sidebar}</div>
      </aside>

      {/* Navegación colapsable en mobile */}
      <details className="group rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] lg:hidden">
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-semibold text-[rgb(var(--text))]">
          {t("site.academyLesson.lessonsInCourse")}
          <ArrowRight
            size={15}
            className="transition-transform group-open:rotate-90"
          />
        </summary>
        <div className="border-t border-[rgb(var(--border))] p-4">{sidebar}</div>
      </details>

      {/* Contenido de la lección */}
      <article className="min-w-0">
        {isAdmin && (
          <div className="mb-5 rounded-xl border border-dashed border-[rgb(var(--primary)/0.5)] bg-[rgb(var(--primary)/0.05)] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-[rgb(var(--primary))]">
              <FlaskConical size={13} />
              {t("site.academyLesson.adminTools")}
            </p>
            <div className="flex flex-wrap gap-2">
              <AdminButton
                busy={adminBusy === "complete-lesson"}
                onClick={() =>
                  runAdminAction("complete-lesson", () =>
                    api.post("/progress", { lessonId }),
                  )
                }
              >
                <CheckCircle2 size={13} />
                {t("site.academyLesson.adminCompleteLesson")}
              </AdminButton>
              <AdminButton
                busy={adminBusy === "reset-lesson"}
                onClick={() =>
                  runAdminAction("reset-lesson", () =>
                    api.post("/progress/admin/reset", {
                      scope: "lesson",
                      lessonId,
                    }),
                  )
                }
              >
                <RotateCcw size={13} />
                {t("site.academyLesson.adminResetLesson")}
              </AdminButton>
              <AdminButton
                busy={adminBusy === "complete-course"}
                onClick={() =>
                  runAdminAction("complete-course", () =>
                    api.post("/progress/admin/complete-course", { courseId }),
                  )
                }
              >
                <CheckCircle2 size={13} />
                {t("site.academyLesson.adminCompleteCourse")}
              </AdminButton>
              <AdminButton
                busy={adminBusy === "reset-course"}
                onClick={() =>
                  runAdminAction("reset-course", () =>
                    api.post("/progress/admin/reset", {
                      scope: "course",
                      courseId,
                    }),
                  )
                }
              >
                <RotateCcw size={13} />
                {t("site.academyLesson.adminResetCourse")}
              </AdminButton>
            </div>
          </div>
        )}
        <p className="text-xs font-bold uppercase tracking-wide text-[rgb(var(--primary))]">
          {t("site.academyLesson.lessonXofY", {
            index: currentIndex >= 0 ? currentIndex + 1 : lesson.order,
            total: totalLessons || lesson.order,
          })}
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-[rgb(var(--text))] sm:text-4xl">
          {lesson.title ?? t("courseDetail.lessonFallback")}
        </h1>
        {lesson.description && (
          <p className="mt-3 text-lg text-[rgb(var(--secondary-text))]">
            {lesson.description}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--primary)/0.4)] bg-[rgb(var(--primary)/0.1)] px-3 py-1 text-xs font-bold text-[rgb(var(--primary-text))]">
            <AppIcon slot="ICON_XP" size={13} fallback={<Zap size={13} />} />+{xp} XP
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--border))] px-3 py-1 text-xs font-bold text-[rgb(var(--text))]">
            <CurrencyIcon currency="coins" size={13} />+{coins}
          </span>
          {isCompleted && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--success)/0.4)] bg-[rgb(var(--success)/0.1)] px-3 py-1 text-xs font-bold text-[rgb(var(--success-text))]">
              <CheckCircle2 size={13} />
              {t("site.academyLesson.completed")}
            </span>
          )}
        </div>

        {lesson.locked && !isAuthenticated ? (
          <div className="mt-8">
            <SignupToSave variant="continue" />
          </div>
        ) : lesson.locked && lesson.lockedReason === "progression" ? (
          <div className="mt-8 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-8 text-center">
            <Lock
              size={28}
              className="mx-auto mb-3 text-[rgb(var(--secondary-text))]"
            />
            <h2 className="text-xl font-bold text-[rgb(var(--text))]">
              {t("site.academyLesson.lockedProgressionTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[rgb(var(--secondary-text))]">
              {t("site.academyLesson.lockedProgressionBody")}
            </p>
            <Link
              href={`/courses/${courseId}`}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[rgb(var(--button))] px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-[rgb(var(--button-text))] transition hover:brightness-110"
            >
              {t("site.academyLesson.backToCourse")}
              <ArrowRight size={15} />
            </Link>
          </div>
        ) : lesson.locked ? (
          <div className="mt-8 rounded-2xl border border-[rgb(var(--cb-warning))] bg-[rgb(var(--cb-warning)/0.08)] p-8 text-center">
            <Lock
              size={28}
              className="mx-auto mb-3 text-[rgb(var(--warning-text))]"
            />
            <h2 className="text-xl font-bold text-[rgb(var(--text))]">
              {t("site.academyLesson.lockedTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[rgb(var(--secondary-text))]">
              {t("site.academyLesson.lockedBody")}
            </p>
            <Link
              href="/premium"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[rgb(var(--button))] px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-[rgb(var(--button-text))] transition hover:brightness-110"
            >
              {t("site.premiumTitle")}
              <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 overflow-hidden rounded-2xl border border-[rgb(var(--border))] bg-gradient-to-br from-[rgb(var(--primary)/0.14)] via-[rgb(var(--card))] to-[rgb(var(--card))] p-6">
              <Sparkles size={22} className="text-[rgb(var(--primary))]" />
              <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">
                {t("site.academyLesson.heroTagline")}
              </p>
            </div>

            {doc.blocks.length > 0 ? (
              <LessonContentRenderer doc={doc} className="mt-8" />
            ) : (
              <p className="mt-8 text-sm italic text-[rgb(var(--secondary-text))]">
                {t("site.academyLesson.noContentYet")}
              </p>
            )}

            {/* Centinela: al entrar en viewport marca la lectura como
                completa y habilita "Continuar". */}
            <div ref={endRef} aria-hidden className="h-px w-full" />

            {/* Transición a los ejercicios */}
            <div className="mt-12 overflow-hidden rounded-2xl border border-[rgb(var(--primary)/0.35)] bg-[rgb(var(--primary)/0.06)] p-6 sm:p-8">
              <h2 className="flex items-center gap-2 text-xl font-black text-[rgb(var(--text))]">
                <Trophy size={20} className="text-[rgb(var(--primary))]" />
                {t("site.academyLesson.readyToPractice")}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[rgb(var(--secondary-text))]">
                {t("site.academyLesson.recap")}
              </p>
              <button
                onClick={() => void handleContinue()}
                disabled={completing || !reachedEnd}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[rgb(var(--button))] px-6 py-3 text-sm font-black uppercase tracking-wide text-[rgb(var(--button-text))] transition hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100"
              >
                {completing ? (
                  <Loader label="" size={16} />
                ) : (
                  <>
                    {continueLabel}
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
              {!reachedEnd && !completing && (
                <p className="mt-2 text-xs text-[rgb(var(--secondary-text))]">
                  {t("site.academyLesson.readToEndHint")}
                </p>
              )}

              {lessonExercises.length > 0 && (
                <LessonExerciseSteps
                  exercises={lessonExercises}
                  theoryDone={isCompleted}
                />
              )}
            </div>
          </>
        )}
      </article>

      {/* Riel derecho */}
      <aside className="hidden lg:block">
        <div className="sticky top-28 space-y-4">
          <div className="rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-4">
            <p className="text-sm font-bold text-[rgb(var(--text))]">
              {t("site.academyLesson.yourProgress")}
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <ChecklistRow
                done={isCompleted}
                label={t("site.academyLesson.readContent")}
              />
              <ChecklistRow
                done={isCompleted && exercisesDone === gradableExercises.length}
                label={
                  gradableExercises.length > 0
                    ? t("site.academyLesson.lessonExercisesProgress", {
                        done: exercisesDone,
                        total: gradableExercises.length,
                      })
                    : t("site.academyLesson.completeExercises")
                }
              />
            </ul>
          </div>

          <CalloutBlock
            variant="tip"
            title={t("site.academyLesson.quickTip")}
            markdown={t("site.academyLesson.quickTipBody")}
          />

          {!lesson.locked && (
          <button
            onClick={() => void handleContinue()}
            disabled={completing || !reachedEnd}
            title={!reachedEnd ? t("site.academyLesson.readToEndHint") : undefined}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[rgb(var(--button))] px-4 py-3 text-sm font-black uppercase tracking-wide text-[rgb(var(--button-text))] transition hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100"
          >
            <Gift size={15} />
            {continueLabel}
          </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function AdminButton({
  children,
  onClick,
  busy,
}: {
  children: React.ReactNode;
  onClick: () => void;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[rgb(var(--border))] bg-[rgb(var(--card))] px-2.5 py-1.5 text-xs font-semibold text-[rgb(var(--text))] transition hover:border-[rgb(var(--primary)/0.6)] disabled:opacity-50"
    >
      {busy ? <Loader label="" size={12} /> : children}
    </button>
  );
}

function ChecklistRow({ done, label }: { done?: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {done ? (
        <CheckCircle2 size={16} className="text-[rgb(var(--success))]" />
      ) : (
        <Circle size={16} className="text-[rgb(var(--border))]" />
      )}
      <span
        className={
          done
            ? "text-[rgb(var(--text))]"
            : "text-[rgb(var(--secondary-text))]"
        }
      >
        {label}
      </span>
    </li>
  );
}

// Los ejercicios de la lección como camino: hecho / siguiente / bloqueado.
function LessonExerciseSteps({
  exercises,
  theoryDone,
}: {
  exercises: SidebarExercise[];
  theoryDone: boolean;
}) {
  const t = useTranslation();
  return (
    <div className="mt-6 border-t border-[rgb(var(--primary)/0.2)] pt-5">
      <p className="text-[0.7rem] font-bold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
        {t("site.academyLesson.exercisesHeading")}
      </p>
      {!theoryDone && (
        <p className="mt-1 text-xs text-[rgb(var(--secondary-text))]">
          {t("site.academyLesson.stepReadFirst")}
        </p>
      )}
      <ol className="mt-3 space-y-2">
        {exercises.map((ex, index) => {
          const locked = !ex.completed && (Boolean(ex.locked) || !theoryDone);
          const row = (
            <>
              <span
                className={classNames(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black",
                  ex.completed
                    ? "bg-[rgb(var(--success)/0.15)] text-[rgb(var(--success))]"
                    : locked
                      ? "bg-[rgb(var(--border)/0.5)] text-[rgb(var(--disabled))]"
                      : "bg-[rgb(var(--primary))] text-[rgb(var(--button-text))]",
                )}
              >
                {ex.completed ? (
                  <CheckCircle2 size={15} />
                ) : locked ? (
                  <Lock size={13} />
                ) : (
                  index + 1
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {ex.title ?? "#" + (index + 1)}
              </span>
              <span className="text-[0.65rem] font-bold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
                {ex.type}
              </span>
            </>
          );
          return (
            <li key={ex.id}>
              {locked ? (
                <div
                  className="flex items-center gap-3 rounded-xl border border-[rgb(var(--border))] px-3 py-2.5 text-[rgb(var(--disabled))]"
                  title={t("site.academyLesson.stepLockedHint")}
                  aria-disabled
                >
                  {row}
                </div>
              ) : (
                <Link
                  href={exercisePath(ex.id, ex.type)}
                  className="flex items-center gap-3 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] px-3 py-2.5 text-[rgb(var(--text))] transition hover:border-[rgb(var(--primary)/0.6)]"
                >
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
