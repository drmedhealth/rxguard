import { DisclaimerBanner } from "@/components/layout/Disclaimer";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Highlights } from "@/components/layout/Highlights";
import { Workspace } from "@/components/layout/Workspace";
import { Hero } from "@/features/hero/components/Hero";

export default function HomePage() {
  return (
    <>
      <a
        href="#workspace"
        className="bg-accent text-accent-fg sr-only z-50 rounded-lg px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to workspace
      </a>
      <DisclaimerBanner />
      <Header />
      <main className="bg-grid">
        <Hero />
        <Workspace />
        <Highlights />
      </main>
      <Footer />
    </>
  );
}
