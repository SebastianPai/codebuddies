"use client";

import { Fragment, useState, useEffect, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "../../../../src/i18n/useTranslation";

import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Download,
  ExternalLink,
  FileCheck2,
  Flame,
  Lock,
  PlayCircle,
  Trophy,
  Zap,
} from "lucide-react";

import { fetcher } from "../../../../utils/fetcher";
import { getCurrentUser } from "../../../../utils/auth";
import { exercisePath, lessonPath } from "@/shared/utils/exercise-path";
import { EmptyState, ErrorState } from "@/shared/ui";
import { CourseReviews } from "@/features/courses/components/course-reviews";
import { CourseProjectSection } from "@/features/courses/components/course-project-section";
import { ReferralCourseBanner } from "@/features/courses/components/referral-course-banner";
import { AppIcon } from "../../../../components/AppIcon";
import { LessonsIcon, ModulesIcon } from "../../../../components/PixelIcons";
import { useApiLang } from "@/shared/hooks/use-api-lang";
import { useInitialData } from "@/features/courses/initial-data-context";
import { CourseLanguageNotice } from "@/features/courses/components/course-language";
import { CourseCover } from "@/features/courses/components/course-cover";
import { courseLevel, courseTech, LEVEL_LABEL_KEY, TECH_LABEL } from "@/features/home/course-meta";

interface CourseExercise {
  id: string;
  title: string | null;
  type: string;
  experience: number;
  locked?: boolean;
  completed?: boolean;
}

interface CertificateStatus {
  completed: boolean;
  eligible: boolean;
  hasCertificate: boolean;
  accessType: string | null;
  certificateId: string | null;
}

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslation();
  const apiLang = useApiLang();

  // Curso en español que ya trajo el layout en el servidor: la página sale
  // con contenido en el HTML (Google/AdSense) y luego se recarga en el idioma
  // y con el progreso del usuario.
  const initialCourse = useInitialData<any>();
  const [course, setCourse] = useState<any>(initialCourse);
  const [loadError, setLoadError] = useState(false);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userXP, setUserXP] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [streak, setStreak] = useState(0); // ← nuevo (puedes calcularlo real)
  const [certificateStatus, setCertificateStatus] =
    useState<CertificateStatus | null>(null);
  const [issuingCertificate, setIssuingCertificate] = useState(false);
  const [certificateError, setCertificateError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoadError(false);

    try {
      const token = localStorage.getItem("token");
      const userId = localStorage.getItem("userId");
      setIsLoggedIn(!!token);

      const lang = apiLang;
      const data = await fetcher(`/courses/${id}?lang=${lang}`);
      setCourse(data);

      if (token && userId) {
        try {
          // El estado de progreso (teoría leída, ejercicios completados y
          // bloqueados) ya viene en /courses/:id para este usuario. Antes se
          // bajaba TODO el historial (/progress/user) y el % mezclaba
          // ejercicios de otros cursos.
          // QW14: antes se recalculaba el nivel acá con una fórmula propia
          // (Math.floor(xp/500)+1) que no coincidía con la real del backend
          // (reward.service.ts::calculateLevel, floor(sqrt(xp/100))+1) — el
          // mismo usuario veía dos niveles distintos según la página. Ahora
          // usa el nivel/XP que ya devuelve /identity/me, autoritativo.
          const [me, status] = await Promise.all([
            getCurrentUser(),
            fetcher(`/certificates/course/${id}/status`),
          ]);
          setStreak(me?.streak ?? 0);
          setUserXP(me?.experience ?? 0);
          setUserLevel(me?.level ?? 1);
          setCertificateStatus(status);
        } catch (err) {
          // Progress/certificate are secondary to the course itself — don't block
          // the page on them, just leave those sections at their default state.
          console.error("Error cargando progreso/certificado", err);
        }
      }
    } catch (err) {
      console.error("Error cargando curso", err);
      setLoadError(true);
    }
  }, [id, apiLang]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Camino lineal del curso: teoría de cada lección + sus ejercicios
  // calificables (LIVE es placeholder, no cuenta). El progreso y el botón
  // "continuar" salen de acá, igual que el candado del backend.
  const path = useMemo(() => {
    const steps: {
      kind: "theory" | "exercise";
      lessonId: string;
      id: string;
      type?: string;
      done: boolean;
    }[] = [];
    for (const lesson of course?.lessons ?? []) {
      steps.push({
        kind: "theory",
        lessonId: lesson.id,
        id: lesson.id,
        done: Boolean(lesson.theoryCompleted),
      });
      for (const ex of lesson.exercises ?? []) {
        if (ex.type === "LIVE") continue;
        steps.push({
          kind: "exercise",
          lessonId: lesson.id,
          id: ex.id,
          type: ex.type,
          done: Boolean(ex.completed),
        });
      }
    }
    const done = steps.filter((step) => step.done).length;
    const next = steps.find((step) => !step.done) ?? null;
    const exercisesDone = steps.filter(
      (step) => step.kind === "exercise" && step.done,
    ).length;
    return { total: steps.length, done, next, exercisesDone };
  }, [course]);

  const progressPercent = path.total
    ? Math.min(100, Math.floor((path.done / path.total) * 100))
    : 0;

  const continueHref = path.next
    ? path.next.kind === "theory"
      ? lessonPath(id, path.next.lessonId)
      : exercisePath(path.next.id, path.next.type ?? "QUIZ")
    : null;

  // Abre por defecto la lección donde está el siguiente paso.
  useEffect(() => {
    if (path.next && openLesson === null) setOpenLesson(path.next.lessonId);
    // Solo al cargar el curso, no cada vez que el usuario colapsa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.next?.lessonId]);

  const handleIssueCertificate = async () => {
    if (!id) return;

    try {
      setIssuingCertificate(true);
      setCertificateError(null);

      const certificate = await fetcher(`/certificates/course/${id}/issue`, {
        method: "POST",
      });

      setCertificateStatus({
        completed: true,
        eligible: true,
        hasCertificate: true,
        accessType: certificateStatus?.accessType ?? null,
        certificateId: certificate.id,
      });
    } catch (err: any) {
      setCertificateError(
        err?.message || t("site.generateCertificateError"),
      );
    } finally {
      setIssuingCertificate(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-6 text-center">
        <ErrorState message={t.courseDetail.loadError} />
        <button
          onClick={loadData}
          className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 py-3 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110"
        >
          {t("common.refresh")}
        </button>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-[rgb(var(--secondary-text))]">
        <p role="status">{t.courseDetail.loading}…</p>
      </div>
    );
  }

  const lessons: any[] = course.lessons ?? [];
  const level = courseLevel(course.difficulty);
  const moduleNames = [...new Set(lessons.map((lesson) => lesson.section).filter(Boolean))] as string[];
  const courseXp = lessons.reduce(
    (sum, lesson) =>
      sum +
      (lesson.exercises ?? [])
        .filter((ex: CourseExercise) => ex.type !== "LIVE")
        .reduce((acc: number, ex: CourseExercise) => acc + (ex.experience ?? 0), 0),
    0,
  );
  const firstLesson = lessons[0];
  const tryHref = firstLesson && !firstLesson.locked ? lessonPath(id, firstLesson.id) : null;
  const tech = courseTech(course.title);

  // Rediseño sin la estética "hacker" de antes (título con cursor "_",
  // descripción en monoespaciada, códigos "L-01", "ACCESO RESTRINGIDO" aunque
  // la lección 1 es abierta, la dificultad sin traducir y el ID interno).
  return (
    <div className="pb-20 pt-8">
      {/* Portada del curso */}
      <header className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))]"
          >
            <ArrowLeft size={15} aria-hidden="true" /> {t("site.courseBack")}
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[rgb(var(--text)/0.08)] px-2.5 py-1 text-xs font-bold">{TECH_LABEL[tech]}</span>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[rgb(var(--text)/0.08)] px-2.5 py-1 text-xs font-bold">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${LEVEL_DOT[level]}`} />
              {t(LEVEL_LABEL_KEY[level])}
            </span>
            {streak > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[rgb(var(--cb-warning)/0.14)] px-2.5 py-1 text-xs font-bold text-[rgb(var(--warning-text))]">
                <Flame size={13} aria-hidden="true" />
                {streak} {t(streak > 1 ? "site.streakDaysPlural" : "site.streakDaysSingular")}
              </span>
            )}
          </div>

          <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-5xl [font-family:var(--font-home-display),system-ui,sans-serif]">
            {course.title}
          </h1>

          {course.description && (
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[rgb(var(--text)/0.8)]">{course.description}</p>
          )}

          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-[rgb(var(--secondary-text))]">
            <span className="inline-flex items-center gap-1.5">
              <LessonsIcon /> {t("site.courseLessonsCount", { count: lessons.length })}
            </span>
            {moduleNames.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <ModulesIcon /> {t("site.courseModulesCount", { count: moduleNames.length })}
              </span>
            )}
            {courseXp > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <AppIcon slot="ICON_XP" size={16} fallback={<Zap size={16} aria-hidden="true" />} />
                {t("site.courseXpTotal", { xp: courseXp })}
              </span>
            )}
          </p>

          {course.prerequisites?.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-[rgb(var(--warning-text))]">{t("site.coursePrerequisitesTitle")}:</span>
              {course.prerequisites.map((prerequisite: { id: string; title: string | null }) => (
                <Link
                  key={prerequisite.id}
                  href={`/courses/${prerequisite.id}`}
                  className="rounded-full border border-[rgb(var(--border))] px-3 py-1 text-xs font-bold hover:border-[rgb(var(--text)/0.5)]"
                >
                  {prerequisite.title}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            {isLoggedIn && path.total > 0 ? (
              continueHref ? (
                <Link href={continueHref} className={PRIMARY_BTN}>
                  {path.done > 0 ? t("site.academyLesson.continueWhereLeft") : t("site.academyLesson.startCourse")}
                </Link>
              ) : (
                <span className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[rgb(var(--success)/0.12)] px-6 font-bold text-[rgb(var(--success-text))]">
                  <CheckCircle2 size={18} aria-hidden="true" /> {t("site.courseCompletedTitle")}
                </span>
              )
            ) : (
              tryHref && (
                <Link href={tryHref} className={PRIMARY_BTN}>
                  {t("site.courseTryFirst")}
                </Link>
              )
            )}
            {isLoggedIn && path.total > 0 && (
              <span className="text-sm text-[rgb(var(--secondary-text))]">
                {t("site.courseStepsDone", { done: path.done, total: path.total })}
              </span>
            )}
          </div>

          <div className="mt-6">
            <ReferralCourseBanner courseId={id} />
          </div>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-3xl bg-black ring-1 ring-[rgb(var(--border)/0.7)]">
          <CourseCover title={course.title} imageUrl={course.imageUrl} large />
        </div>
      </header>

      <div className="mt-6">
        <CourseLanguageNotice languages={course.languages} />
      </div>

      <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12 xl:gap-14">
        {/* Temario */}
        <section className="lg:col-span-8" aria-labelledby="course-syllabus">
          <h2
            id="course-syllabus"
            className="text-4xl leading-none [font-family:var(--font-home-impact),system-ui,sans-serif] font-black uppercase italic"
          >
            {t("site.courseSyllabus")}
          </h2>

          {lessons.length === 0 ? (
            <div className="mt-8">
              <EmptyState title={t.courseDetail.noLessons} />
            </div>
          ) : (
            <ol className="mt-8">
              {lessons.map((lesson: any, index: number) => {
                const isOpen = openLesson === lesson.id;
                // Las lecciones seguidas con el mismo módulo van bajo un solo título.
                const sectionStart = Boolean(lesson.section) && lesson.section !== lessons[index - 1]?.section;
                // El backend ya calcula el candado (course.service.ts) contra
                // la suscripción real del usuario.
                const isLocked = Boolean(lesson.locked);
                const isProgressionLocked = isLocked && lesson.lockedReason === "progression";
                // La teoría siempre se puede leer: solo el candado Premium
                // cierra la lección; el de progresión frena los ejercicios.
                const canOpen = !isLocked || isProgressionLocked;
                const gradable: CourseExercise[] = (lesson.exercises ?? []).filter(
                  (ex: CourseExercise) => ex.type !== "LIVE",
                );
                const lessonXp = gradable.reduce((acc, ex) => acc + (ex.experience ?? 0), 0);
                const theoryDone = Boolean(lesson.theoryCompleted);
                const completedCount = gradable.filter((ex) => ex.completed).length + (theoryDone ? 1 : 0);
                const totalInLesson = gradable.length + 1;
                const lessonDone = isLoggedIn && completedCount === totalInLesson;
                const isCurrent = path.next?.lessonId === lesson.id;
                const isLast = index === lessons.length - 1;

                return (
                  <Fragment key={lesson.id}>
                    {sectionStart && (
                      <li className={`list-none ${index === 0 ? "" : "pt-8"} pb-4`}>
                        <p className="text-xs uppercase tracking-[0.1em] text-[rgb(var(--primary))] [font-family:var(--font-home-pixel),ui-monospace,monospace]">
                          {t("site.courseModuleLabel", { n: moduleNames.indexOf(lesson.section) + 1 })}
                        </p>
                        <h3 className="mt-1 text-xl font-bold tracking-tight">{lesson.section}</h3>
                      </li>
                    )}
                    <li className="relative grid grid-cols-[2.5rem_1fr] gap-4">
                      {/* Línea del recorrido + nodo de la lección */}
                      {!isLast && (
                        <span aria-hidden="true" className="absolute left-[1.2rem] top-11 bottom-0 w-px bg-[rgb(var(--border))]" />
                      )}
                      <span
                        aria-hidden="true"
                        className={`pixel-corners relative z-10 mt-3 flex h-10 w-10 items-center justify-center text-sm font-bold [font-family:var(--font-home-pixel),ui-monospace,monospace] ${
                          lessonDone
                            ? "bg-[rgb(var(--success)/0.15)] text-[rgb(var(--success-text))]"
                            : isLocked
                              ? "bg-[rgb(var(--card))] text-[rgb(var(--disabled))] ring-1 ring-[rgb(var(--border))]"
                              : isCurrent
                                ? "bg-[rgb(var(--button))] text-[rgb(var(--button-text))]"
                                : "bg-[rgb(var(--card))] text-[rgb(var(--text))] ring-1 ring-[rgb(var(--border))]"
                        }`}
                      >
                        {lessonDone ? <Check size={18} /> : isLocked ? <Lock size={15} /> : lesson.order}
                      </span>

                      <div className={`mb-3 rounded-2xl ${isOpen ? "bg-[rgb(var(--card))] ring-1 ring-[rgb(var(--border)/0.7)]" : ""}`}>
                        <button
                          disabled={!canOpen}
                          onClick={() => setOpenLesson(isOpen ? null : lesson.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors disabled:cursor-not-allowed ${
                            isOpen ? "" : "hover:bg-[rgb(var(--text)/0.04)]"
                          }`}
                          aria-expanded={isOpen}
                          aria-controls={`lesson-content-${lesson.id}`}
                          title={isLocked && isProgressionLocked ? t("site.courseLockedHint") : undefined}
                        >
                          <span className="min-w-0">
                            <span
                              id={`lesson-${lesson.id}`}
                              className={`block text-lg font-semibold leading-snug ${isLocked ? "text-[rgb(var(--secondary-text))]" : ""}`}
                            >
                              {lesson.title || t.courseDetail.lessonFallback}
                            </span>
                            <span className="mt-0.5 block text-sm text-[rgb(var(--secondary-text))]">
                              {isLoggedIn && !isLocked
                                ? t("site.courseStepsDone", { done: completedCount, total: totalInLesson })
                                : [
                                    gradable.length > 0 ? t("site.courseExercisesCount", { count: gradable.length }) : null,
                                    lessonXp > 0 ? `${lessonXp} XP` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                              {isLocked && isProgressionLocked && (
                                <span className="sr-only"> · {t("site.courseLockedHint")}</span>
                              )}
                            </span>
                          </span>
                          {canOpen && (
                            <ChevronDown
                              size={20}
                              aria-hidden="true"
                              className={`shrink-0 text-[rgb(var(--secondary-text))] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                            />
                          )}
                        </button>

                        {isLocked && !isProgressionLocked && (
                          <Link
                            href="/premium"
                            className="mx-4 mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--text))] underline decoration-[rgb(var(--text)/0.3)] underline-offset-4"
                          >
                            <Crown size={14} aria-hidden="true" /> {t("site.premiumTitle")}
                          </Link>
                        )}

                        <AnimatePresence initial={false}>
                          {isOpen && canOpen && (
                            <motion.div
                              id={`lesson-content-${lesson.id}`}
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: "easeOut" }}
                              className="overflow-hidden"
                            >
                              <div className="space-y-4 px-4 pb-4">
                                {lesson.description && (
                                  <p className="leading-relaxed text-[rgb(var(--text)/0.75)]">{lesson.description}</p>
                                )}
                                <ul className="divide-y divide-[rgb(var(--border)/0.6)] overflow-hidden rounded-xl border border-[rgb(var(--border)/0.7)]">
                                  <li>
                                    <Link href={lessonPath(id, lesson.id)} className={STEP_ROW}>
                                      {theoryDone ? (
                                        <CheckCircle2 size={19} className="shrink-0 text-[rgb(var(--success))]" aria-hidden="true" />
                                      ) : (
                                        <BookOpen size={19} className="shrink-0 text-[rgb(var(--text))]" aria-hidden="true" />
                                      )}
                                      <span className="min-w-0 flex-1 truncate font-semibold">
                                        {theoryDone ? t("site.academyLesson.reviewTheory") : t("courseDetail.startLesson")}
                                      </span>
                                      <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
                                        {t("site.academyLesson.stepTheory")}
                                      </span>
                                    </Link>
                                  </li>
                                  {lesson.exercises?.map((ex: CourseExercise) => {
                                    const completed = Boolean(ex.completed);
                                    const exLocked = !completed && Boolean(ex.locked);
                                    const row = (
                                      <>
                                        {completed ? (
                                          <CheckCircle2 size={19} className="shrink-0 text-[rgb(var(--success))]" aria-hidden="true" />
                                        ) : exLocked ? (
                                          <Lock size={17} className="shrink-0" aria-hidden="true" />
                                        ) : (
                                          <PlayCircle size={19} className="shrink-0 text-[rgb(var(--text))]" aria-hidden="true" />
                                        )}
                                        <span className="min-w-0 flex-1 truncate font-semibold">{ex.title}</span>
                                        <span className="shrink-0 text-sm text-[rgb(var(--secondary-text))]">
                                          {completed ? t.courseDetail.xpClaimed : `+${ex.experience} XP`}
                                        </span>
                                      </>
                                    );
                                    return (
                                      <li key={ex.id}>
                                        {exLocked ? (
                                          <div
                                            aria-disabled
                                            title={t("site.academyLesson.stepLockedHint")}
                                            className={`${STEP_ROW} cursor-not-allowed text-[rgb(var(--disabled))] hover:bg-transparent`}
                                          >
                                            {row}
                                          </div>
                                        ) : (
                                          <Link href={exercisePath(ex.id, ex.type)} className={STEP_ROW}>
                                            {row}
                                          </Link>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                                {(!lesson.exercises || lesson.exercises.length === 0) && (
                                  <p className="py-4 text-center text-sm text-[rgb(var(--secondary-text))]">
                                    {t.courseDetail.exercisesEmpty}
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </li>
                  </Fragment>
                );
              })}
            </ol>
          )}

          <div className="mt-14 space-y-12">
            <CourseReviews courseId={id} />
            <CourseProjectSection courseId={id} />
          </div>
        </section>

        {/* Columna lateral */}
        <aside className="space-y-5 self-start lg:sticky lg:top-28 lg:col-span-4">
          {!isLoggedIn ? (
            <div className="rounded-2xl bg-[rgb(var(--card))] p-6 ring-1 ring-[rgb(var(--border)/0.7)]">
              <div className="flex items-center gap-3">
                {/* Buddy: el mismo robot de los cursos y del logo. */}
                <Image src="/robot-head.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
                <h2 className="text-xl font-bold tracking-tight">{t("site.courseGuestTitle")}</h2>
              </div>
              <p className="mt-2 leading-relaxed text-[rgb(var(--secondary-text))]">{t("site.courseGuestText")}</p>
              <div className="mt-5 flex flex-col gap-2.5">
                {tryHref && (
                  <Link href={tryHref} className={`${PRIMARY_BTN} w-full`}>
                    {t("site.courseTryFirst")}
                  </Link>
                )}
                <Link
                  href={`/register?redirect=${encodeURIComponent(`/courses/${id}`)}`}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[rgb(var(--border))] px-5 font-bold transition-colors hover:border-[rgb(var(--text)/0.5)]"
                >
                  {t("site.courseCreateAccount")}
                </Link>
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/courses/${id}`)}`}
                  className="text-center text-sm font-semibold text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))]"
                >
                  {t("site.courseHaveAccount")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[rgb(var(--card))] p-6 ring-1 ring-[rgb(var(--border)/0.7)]">
              <div className="flex items-baseline justify-between">
                <h2 className="text-xl font-bold tracking-tight">{t("site.courseYourProgress")}</h2>
                <span className="text-sm font-semibold text-[rgb(var(--secondary-text))]">
                  {t("site.courseLevelYou", { level: userLevel })}
                </span>
              </div>
              <div className="mt-5 flex items-end justify-between">
                <span className="text-5xl leading-none [font-family:var(--font-home-impact),system-ui,sans-serif] font-black italic">
                  {progressPercent}%
                </span>
                <span className="text-sm text-[rgb(var(--secondary-text))]">
                  {t("site.courseStepsDone", { done: path.done, total: path.total })}
                </span>
              </div>
              <div
                className="mt-3 h-2.5 overflow-hidden rounded-full bg-[rgb(var(--progress-background))]"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t("site.courseYourProgress")}
              >
                <motion.div
                  className="h-full rounded-full bg-[rgb(var(--primary))]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[rgb(var(--border)/0.6)] pt-5">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
                    {t("site.courseExercisesDone")}
                  </dt>
                  <dd className="mt-1 text-2xl font-bold">{path.exercisesDone}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[rgb(var(--secondary-text))]">
                    {t("site.courseXpEarned")}
                  </dt>
                  <dd className="mt-1 text-2xl font-bold">{userXP.toLocaleString()}</dd>
                </div>
              </dl>
            </div>
          )}

          {isLoggedIn && certificateStatus && (
            <CertificatePanel
              courseId={id}
              status={certificateStatus}
              issuing={issuingCertificate}
              error={certificateError}
              onIssue={handleIssueCertificate}
            />
          )}

          <div className="rounded-2xl p-6 ring-1 ring-[rgb(var(--border)/0.7)]">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[rgb(var(--secondary-text))]">
              {t.courseDetail.summary.title}
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <SummaryRow label={t("site.courseSummaryLessons")} value={lessons.length} />
              {moduleNames.length > 0 && <SummaryRow label={t("site.courseSummaryModules")} value={moduleNames.length} />}
              <SummaryRow label={t("site.courseLevelLabel")} value={t(LEVEL_LABEL_KEY[level])} />
              {courseXp > 0 && <SummaryRow label={t("site.courseSummaryXp")} value={courseXp} />}
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

const PRIMARY_BTN =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-6 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))]";
const STEP_ROW =
  "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[rgb(var(--text)/0.04)]";
const LEVEL_DOT = { EASY: "bg-emerald-400", MEDIUM: "bg-amber-400", HARD: "bg-rose-400" } as const;

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-[rgb(var(--secondary-text))]">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function CertificatePanel({
  courseId,
  status,
  issuing,
  error,
  onIssue,
}: {
  courseId: string;
  status: CertificateStatus;
  issuing: boolean;
  error: string | null;
  onIssue: () => void;
}) {
  const t = useTranslation();
  const card = "rounded-2xl bg-[rgb(var(--card))] p-6 ring-1 ring-[rgb(var(--border)/0.7)]";
  const title = "flex items-center gap-2.5 text-lg font-bold tracking-tight";
  const primary =
    "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[rgb(var(--button))] px-5 font-bold text-[rgb(var(--button-text))] transition hover:brightness-110 disabled:opacity-60";
  const secondary =
    "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[rgb(var(--border))] px-5 font-bold transition-colors hover:border-[rgb(var(--text)/0.5)]";

  if (!status.completed) {
    return (
      <div className={card}>
        <h2 className={title}>
          <FileCheck2 size={20} aria-hidden="true" /> {t("site.certificateHeading")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[rgb(var(--secondary-text))]">
          {t("site.completeCourseUnlockCertificateHint")}
        </p>
      </div>
    );
  }

  if (status.hasCertificate && status.certificateId) {
    return (
      <div className={card}>
        <h2 className={title}>
          <Trophy size={20} aria-hidden="true" className="text-[rgb(var(--primary))]" /> {t("site.certificateIssuedTitle")}
        </h2>
        <div className="mt-4 space-y-2.5">
          <Link href={`/certificates/${status.certificateId}`} className={primary}>
            {t("site.viewCertificateLink")} <ExternalLink size={16} aria-hidden="true" />
          </Link>
          <Link href={`/certificates/${status.certificateId}?print=1`} className={secondary}>
            {t("site.downloadPdf")} <Download size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  if (status.eligible) {
    return (
      <div className={card}>
        <h2 className={title}>
          <Award size={20} aria-hidden="true" className="text-[rgb(var(--primary))]" /> {t("site.certificateAvailableTitle")}
        </h2>
        <button onClick={onIssue} disabled={issuing} className={`${primary} mt-4`}>
          {issuing ? t("site.generatingEllipsis") : t("site.generateCertificateButton")}
        </button>
        {error && <p className="mt-3 text-sm text-[rgb(var(--error-text))]">{error}</p>}
      </div>
    );
  }

  return (
    <div className={card}>
      <h2 className={title}>{t("site.courseCompletedTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[rgb(var(--secondary-text))]">
        {t("site.getVerifiableCertificateHint")}
      </p>
      <div className="mt-4 space-y-2.5">
        <Link href={`/certificates/buy/${courseId}`} className={primary}>
          {t("site.buyCertificateTitle")}
        </Link>
        <Link href="/premium" className={secondary}>
          {t("site.getPremiumLink")} <Crown size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
