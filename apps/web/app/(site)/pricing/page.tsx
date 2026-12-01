import { headers } from "next/headers";
import { PAYMENTS_WITH_WOMPI } from "@/config/payments";
import { PricingPageClient } from "../../../src/features/pricing/components/PricingPageClient";
import { WompiPricingClient } from "../../../src/features/pricing/components/WompiPricingClient";

const FAKE_COUNTRY_CODES = new Set(["OTHERS", "UNKNOWN", "XX", "ZZ", "T1"]);

export default async function PricingPage() {
  // Con Wompi (Colombia) solo se vende Pro prepago en pesos; Paddle queda
  // para cuando se apruebe la cuenta.
  if (PAYMENTS_WITH_WOMPI) {
    return <WompiPricingClient />;
  }

  const headerList = await headers();
  // x-vercel-ip-country es el ejemplo estandar de header de geo-IP server-
  // side. Si no viene (por ejemplo, fuera de la red de Vercel), no se manda
  // ningun country code a Paddle.PricePreview() -- deja que Paddle
  // auto-detecte el pais del visitante en vez de asumir uno falso.
  const rawCountry = headerList.get("x-vercel-ip-country");
  const countryCode =
    rawCountry && !FAKE_COUNTRY_CODES.has(rawCountry.toUpperCase())
      ? rawCountry.toUpperCase()
      : undefined;

  return <PricingPageClient countryCode={countryCode} />;
}
