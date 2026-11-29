import type { Metadata } from "next";

export const metadata: Metadata = {
  // Sin contenido propio que indexar (formulario o botón de compra).
  robots: { index: false, follow: true },
  title: "Iniciar sesión",
  description: "Entra a tu cuenta de CodeBuddies y sigue aprendiendo a programar donde lo dejaste.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
