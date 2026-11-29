import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RETOS, getReto } from "@/features/retos/retos";
import { RetoPlayground } from "@/features/retos/RetoPlayground";

// Enlace corto de cada reto de Python que se publica en Facebook: codebuddies.tech/r/5
export function generateStaticParams() {
  return RETOS.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const reto = getReto(id);
  if (!reto) return {};
  const title = `Reto de Python #${reto.id}: ¿qué imprime este código?`;
  const description = "Elige tu respuesta y córrelo en el celular, sin instalar nada ni crear cuenta.";
  const image = { url: `/retos/og-${reto.id}.png`, width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    alternates: { canonical: `/r/${reto.id}` },
    openGraph: { title, description, url: `/r/${reto.id}`, images: [image], type: "website" },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function RetoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reto = getReto(id);
  if (!reto) notFound();
  return <RetoPlayground reto={reto} />;
}
