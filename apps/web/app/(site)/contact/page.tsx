import type { Metadata } from "next";
import { InfoPage } from "@/features/info/InfoPage";
import { CONTACT } from "@/features/info/content";

export const metadata: Metadata = {
  title: "Contacto",
  description: CONTACT.es.summary,
};

export default function ContactPage() {
  return <InfoPage docs={CONTACT} currentHref="/contact" />;
}
