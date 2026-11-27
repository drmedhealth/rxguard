import type { ReactNode } from "react";
import { DisclaimerBanner } from "./Disclaimer";
import { Footer } from "./Footer";
import { Header } from "./Header";

/** App shell for content pages (privacy, terms, support, 404). */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#content"
        className="bg-accent text-accent-fg sr-only z-50 rounded-lg px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <DisclaimerBanner />
      <Header />
      <main id="content" className="bg-grid">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">{children}</div>
      </main>
      <Footer />
    </>
  );
}

/** Consistent typography for long-form content pages. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted [&_a]:text-accent [&_h2]:text-fg [&_h3]:text-fg [&_strong]:text-fg flex flex-col gap-4 text-base leading-relaxed [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h3]:mt-2 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      {children}
    </div>
  );
}
