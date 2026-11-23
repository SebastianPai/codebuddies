import { brandFontVars } from "../fonts";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import RewardsHub from "../../components/rewards-hub/RewardsHub";
import LegalUpdateNotice from "../../components/consent/LegalUpdateNotice";

// La portada tiene su propio layout (mismo Navbar, Footer y avisos que
// app/(site)) para que sus secciones vayan de borde a borde: el layout del
// sitio encierra todo en una columna de max-w-7xl.
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className={`${brandFontVars} min-h-screen`}>{children}</main>
      <Footer />
      <RewardsHub />
      <LegalUpdateNotice />
    </>
  );
}
