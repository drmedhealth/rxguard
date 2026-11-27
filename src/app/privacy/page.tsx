import { PageShell, Prose } from "@/components/layout/PageShell";
import { ISSUES_URL } from "@/lib/site";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How RxGuard handles your data: no RxGuard server, no analytics, no cookies. Data stays in your browser and goes only to the services you choose.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PageShell>
      <h1 className="text-fg text-3xl font-semibold tracking-tight sm:text-4xl">Privacy</h1>
      <p className="text-muted mt-2 text-sm">Last updated 27 November 2026</p>
      <div className="mt-8">
        <Prose>
          <p>
            <strong>Short version:</strong> RxGuard has no server of its own, no accounts, no
            analytics, no tracking and no cookies. Your data stays in your browser. It is only sent
            to the public drug databases and the AI provider you choose, when you use a feature that
            needs them.
          </p>

          <h2>What is stored, and where</h2>
          <p>Everything is stored on your device, in this browser only:</p>
          <ul>
            <li>
              <strong>localStorage:</strong> your medication list, health profile, the latest
              interaction report, wallet-card details, as-needed dose log, settings and theme. API
              keys are stored here only in encrypted form (AES-GCM).
            </li>
            <li>
              <strong>IndexedDB:</strong> the device encryption key (non-extractable), your dose
              history, and a cache of public RxNav and openFDA responses.
            </li>
            <li>
              <strong>Service worker cache:</strong> the app&apos;s own files (HTML, scripts,
              styles, icons) so it can open offline. It never stores requests to AI providers or
              drug databases.
            </li>
          </ul>
          <p>
            You can export a backup, or erase all of it at any time with{" "}
            <strong>Settings → Delete all my data</strong>.
          </p>

          <h2>What is sent, and to whom</h2>
          <ul>
            <li>
              <strong>NIH RxNav (rxnav.nlm.nih.gov):</strong> the text you type in medication
              search, and RxNorm identifiers to look up ingredients.
            </li>
            <li>
              <strong>openFDA (api.fda.gov):</strong> active ingredient names, to fetch drug label
              sections.
            </li>
            <li>
              <strong>Your chosen AI provider</strong> (Anthropic, OpenAI, Google Gemini,
              OpenRouter, or your own Ollama), only when you run a check, ask for cost tips or scan
              a label, using your own API key:
              <ul>
                <li>
                  medication names, strengths, doses and ingredients, with FDA label excerpts;
                </li>
                <li>
                  your health profile (age, sex, weight, pregnancy status, kidney and liver
                  function, allergies and conditions) for the condition-aware check;
                </li>
                <li>the photo you choose when you scan a label.</li>
              </ul>
              Wallet-card details (name, emergency contact, prescriber, pharmacy), dose history and
              your as-needed dose log are never sent to an AI provider.
            </li>
          </ul>
          <p>
            Requests go directly from your browser to these services. RxGuard never proxies or sees
            them. Each provider handles your data under its own terms and privacy policy, which
            apply to you as their customer.
          </p>

          <h2>Hosting</h2>
          <p>
            The site is static files hosted on Render. Like any web host, Render keeps standard
            access logs (IP address, user agent, requested path and time). No health data is ever
            sent to us or to the host, because the app never sends it anywhere except the services
            listed above.
          </p>

          <h2>Patient data</h2>
          <p>
            RxGuard is a personal tool. Do not use it with patient protected health information
            (PHI) unless you have your own Business Associate Agreement (BAA) or equivalent
            agreement with the AI provider you choose, and your organisation allows it.
          </p>

          <h2>Contact</h2>
          <p>
            Questions or concerns? Please{" "}
            <a href={ISSUES_URL} target="_blank" rel="noreferrer">
              open an issue on GitHub
            </a>
            . Do not include personal health information in an issue.
          </p>
        </Prose>
      </div>
    </PageShell>
  );
}
