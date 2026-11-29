import type { MetadataRoute } from "next";
import { getApiUrl } from "@/config/env";
import { SITE_URL } from "@/config/site";

interface ListItem {
  id: string;
  slug?: string;
  updatedAt?: string;
}

async function fetchList(path: string): Promise<ListItem[]> {
  try {
    const res = await fetch(`${getApiUrl()}${path}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as ListItem[]) : [];
  } catch {
    // El sitemap no debe romperse si la API está caída — se sirve solo con
    // las rutas estáticas en ese caso.
    return [];
  }
}

interface CourseLessons {
  courseId: string;
  updatedAt?: string;
  lessons: { id: string }[];
}

async function fetchCourseLessons(courseId: string): Promise<CourseLessons> {
  try {
    const res = await fetch(`${getApiUrl()}/courses/${courseId}?lang=es`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { courseId, lessons: [] };
    const data = (await res.json()) as {
      updatedAt?: string;
      lessons?: { id?: unknown; lockedReason?: unknown }[];
    };
    const lessons = (data.lessons ?? [])
      // Una lección Premium no muestra su teoría: no tiene sentido indexarla.
      .filter((l) => typeof l.id === "string" && l.lockedReason !== "premium")
      .map((l) => ({ id: l.id as string }));
    return { courseId, updatedAt: data.updatedAt, lessons };
  } catch {
    return { courseId, lessons: [] };
  }
}

// Solo páginas públicas e indexables (las privadas llevan noindex en su
// layout y están bloqueadas en robots.ts). Login, registro y /premium no van:
// no tienen contenido propio y llevan noindex. /paths solo si hay rutas.
const STATIC_PAGES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "", changeFrequency: "daily", priority: 1 },
  { path: "courses", changeFrequency: "daily", priority: 0.9 },
  { path: "pricing", changeFrequency: "monthly", priority: 0.8 },
  { path: "rankings", changeFrequency: "daily", priority: 0.6 },
  { path: "community", changeFrequency: "daily", priority: 0.6 },
  { path: "taller", changeFrequency: "weekly", priority: 0.5 },
  { path: "shop", changeFrequency: "weekly", priority: 0.5 },
  { path: "about", changeFrequency: "monthly", priority: 0.5 },
  { path: "contact", changeFrequency: "yearly", priority: 0.4 },
  { path: "terms", changeFrequency: "yearly", priority: 0.3 },
  { path: "privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "cookies", changeFrequency: "yearly", priority: 0.3 },
  { path: "refund-policy", changeFrequency: "yearly", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = STATIC_PAGES.map((page) => ({
    url: page.path ? `${SITE_URL}/${page.path}` : SITE_URL,
    lastModified: now,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  const [courses, paths] = await Promise.all([
    fetchList("/courses?lang=es"),
    fetchList("/learning-paths?lang=es"),
  ]);

  const courseRoutes: MetadataRoute.Sitemap = courses.map((course) => ({
    url: `${SITE_URL}/courses/${course.id}`,
    lastModified: course.updatedAt ? new Date(course.updatedAt) : now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Cada lección: la teoría es pública (también sin cuenta), así que es el
  // contenido principal que Google tiene que encontrar.
  const details = await Promise.all(
    courses.map((course) => fetchCourseLessons(course.id)),
  );
  const lessonRoutes: MetadataRoute.Sitemap = details.flatMap((detail) =>
    detail.lessons.map((lesson) => ({
      url: `${SITE_URL}/courses/${detail.courseId}/lessons/${lesson.id}`,
      lastModified: detail.updatedAt ? new Date(detail.updatedAt) : now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  );

  const pathsIndex: MetadataRoute.Sitemap = paths.length
    ? [{ url: `${SITE_URL}/paths`, lastModified: now, changeFrequency: "weekly", priority: 0.8 }]
    : [];

  const pathRoutes: MetadataRoute.Sitemap = paths
    .filter((path) => path.slug)
    .map((path) => ({
      url: `${SITE_URL}/paths/${path.slug}`,
      lastModified: path.updatedAt ? new Date(path.updatedAt) : now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  return [...staticRoutes, ...pathsIndex, ...courseRoutes, ...lessonRoutes, ...pathRoutes];
}
