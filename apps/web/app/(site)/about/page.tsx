import type { Metadata } from "next";
import { InfoPage } from "@/features/info/InfoPage";
import { ABOUT } from "@/features/info/content";

export const metadata: Metadata = {
  title: "Sobre CodeBuddies",
  description: ABOUT.es.summary,
};

export default function AboutPage() {
  return <InfoPage docs={ABOUT} currentHref="/about" />;
}
