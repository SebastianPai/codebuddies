import type { Metadata } from "next";
import { getApiUrl } from "@/config/env";

const BASE = {
  title: "Rutas de aprendizaje",
  description: "Rutas guiadas de cursos para aprender programación paso a paso en CodeBuddies.",
};

// Sin rutas configuradas la página queda vacía: noindex para que Google (y
// la revisión de AdSense) no la cuente como contenido vacío o en construcción.
export async function generateMetadata(): Promise<Metadata> {
  try {
    const res = await fetch(`${getApiUrl()}/learning-paths?lang=es`, { next: { revalidate: 3600 } });
    const data = res.ok ? ((await res.json()) as unknown) : [];
    if (Array.isArray(data) && data.length > 0) return BASE;
  } catch {
    // API caída: mejor no indexar una página que no pudo cargar.
  }
  return { ...BASE, robots: { index: false, follow: true } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
