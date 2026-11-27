import { PageShell, Prose } from "@/components/layout/PageShell";
import { ISSUES_URL, REPO_URL } from "@/lib/site";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of use and accessibility",
  description:
    "RxGuard is for educational use only. It is not medical advice, not FDA-cleared, and is provided without warranty under the MIT licence.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PageShell>
      <h1 className="text-fg text-3xl font-semibold tracking-tight sm:text-4xl">Terms of use</h1>
      <p className="text-muted mt-2 text-sm">Last updated 27 November 2026</p>
      <div className="mt-8">
        <Prose>
          <h2>Educational use only</h2>
          <p>
            RxGuard is an informational and educational tool. It is{" "}
            <strong>not medical advice</strong>, diagnosis or treatment, and it does not replace a
            pharmacist, doctor or other qualified healthcare professional. AI output and public
            label data can be wrong, incomplete or out of date. Always confirm with a pharmacist or
            doctor before you start, stop or change how you take any medicine.
          </p>
          <p>
            RxGuard is <strong>not a medical device</strong> and has not been cleared or approved by
            the U.S. Food and Drug Administration (FDA) or any other regulator.
          </p>

          <h2>Emergencies</h2>
          <p>
            RxGuard is not for emergencies. If you think you or someone else may be having a medical
            emergency or an overdose, call your local emergency number (for example 911 in the US,
            112 in the EU, 999 in the UK) or your poison control centre immediately.
          </p>

          <h2>Your API keys and costs</h2>
          <p>
            You bring your own AI provider key. You are responsible for your use of that provider,
            for complying with its terms, and for any usage fees it charges. Set spending limits
            with your provider if you are concerned about costs.
          </p>

          <h2>No warranty</h2>
          <p>
            RxGuard is open-source software released under the{" "}
            <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
              MIT licence
            </a>
            . It is provided &quot;as is&quot;, without warranty of any kind, express or implied. In
            no event shall the authors or copyright holders be liable for any claim, damages or
            other liability arising from the software or its use.
          </p>

          <h2 id="accessibility">Accessibility statement</h2>
          <p>
            We aim for RxGuard to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level
            AA. In particular:
          </p>
          <ul>
            <li>Everything works with a keyboard, with visible focus indicators.</li>
            <li>
              Text meets AA contrast in light and dark themes, and severity is never shown by colour
              alone.
            </li>
            <li>
              The 3D interaction graph has an equivalent, fully accessible list of the same
              findings.
            </li>
            <li>Animations respect your reduced-motion setting, and 3D can be turned off.</li>
            <li>Forms have labels, and status updates are announced to screen readers.</li>
          </ul>
          <p>
            If something is hard to use with your assistive technology, please{" "}
            <a href={ISSUES_URL} target="_blank" rel="noreferrer">
              tell us on GitHub
            </a>
            , and we will treat it as a bug.
          </p>

          <h2>Changes</h2>
          <p>
            These terms may change as the project evolves. Changes are tracked in the public
            repository.
          </p>
        </Prose>
      </div>
    </PageShell>
  );
}
