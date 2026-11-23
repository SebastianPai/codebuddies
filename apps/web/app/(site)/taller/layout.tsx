import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Taller de la comunidad",
  description: "Objetos decorativos para el juego de CodeBuddies, diseñados por la comunidad. Se consiguen solo con monedas del juego, sin dinero real entre usuarios.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
