import { Barlow_Condensed, Bricolage_Grotesque, Pixelify_Sans } from "next/font/google";

// Fuentes de marca, compartidas por la portada y el resto del sitio para que
// los títulos se vean de la misma familia en todas las páginas.
export const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-home-display",
  display: "swap",
});

export const pixel = Pixelify_Sans({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-home-pixel",
  display: "swap",
});

// Titulares en mayúscula, cursiva y condensada (estilo red.org).
export const impact = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["800", "900"],
  style: ["italic"],
  variable: "--font-home-impact",
  display: "swap",
});

export const brandFontVars = `${display.variable} ${pixel.variable} ${impact.variable}`;
