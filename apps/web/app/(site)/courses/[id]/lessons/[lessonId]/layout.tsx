import type { Metadata } from "next";
import { getApiUrl } from "@/config/env";
import { InitialDataProvider } from "@/features/courses/initial-data-context";

interface LessonLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string; lessonId: string }>;
}

interface LessonMetadataPayload {
  title?: string | null;
  description?: string | null;
}

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${getApiUrl()}${path}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchLesson(
  lessonId: string,
): Promise<LessonMetadataPayload | null> {
  try {
    const res = await fetch(
      `${getApiUrl()}/lessons/${lessonId}?lang=es`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    return (await res.json()) as LessonMetadataPayload;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: LessonLayoutProps): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = await fetchLesson(lessonId);

  if (!lesson?.title) {
    return { title: "Lección" };
  }

  return {
    title: lesson.title,
    description: lesson.description ?? undefined,
  };
}

// Lección y curso en español, traídos en el servidor: la lección sale con su
// contenido en el HTML (la primera de cada curso es pública) y la página los
// reemplaza en el navegador con el idioma y el progreso del usuario.
export default async function LessonLayout({ children, params }: LessonLayoutProps) {
  const { id, lessonId } = await params;
  const [lesson, course] = await Promise.all([
    fetchJson<unknown>(`/lessons/${lessonId}?lang=es`),
    fetchJson<unknown>(`/courses/${id}?lang=es`),
  ]);
  return <InitialDataProvider value={{ lesson, course }}>{children}</InitialDataProvider>;
}
