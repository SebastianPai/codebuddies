import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // El token va en la URL: que no se filtre a otros sitios por el Referer.
  referrer: "no-referrer",
  title: "Elegir contraseña nueva",
  description: "Elige una contraseña nueva para tu cuenta de CodeBuddies.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
