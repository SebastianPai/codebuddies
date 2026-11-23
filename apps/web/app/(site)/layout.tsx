import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import RewardsHub from "../../components/rewards-hub/RewardsHub";
import LegalUpdateNotice from "../../components/consent/LegalUpdateNotice";
import { brandFontVars } from "../fonts";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />

      <main className={`${brandFontVars} pt-24 pb-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[calc(100vh-100px)]`}>
        {children}
      </main>

      <Footer />
      <RewardsHub />
      <LegalUpdateNotice />
    </>
  );
}
