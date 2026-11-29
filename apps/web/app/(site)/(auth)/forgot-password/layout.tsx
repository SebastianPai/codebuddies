import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: "Recuperar contraseña",
  description: "Recibe un enlace para elegir una contraseña nueva en CodeBuddies.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
