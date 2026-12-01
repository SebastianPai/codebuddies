import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Planes y precios",
  description: "Lo que puedes aprender gratis en CodeBuddies y lo que incluye Pro por 1 mes o 1 año.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
