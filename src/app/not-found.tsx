import { PageShell } from "@/components/layout/PageShell";
import { Icon } from "@/components/ui/Icon";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <PageShell>
      <div className="flex flex-col items-start gap-5">
        <span className="bg-accent-soft text-accent grid h-14 w-14 place-items-center rounded-2xl">
          <Icon name="search" size={26} />
        </span>
        <p className="text-accent text-sm font-semibold">404</p>
        <h1 className="text-fg text-3xl font-semibold tracking-tight sm:text-4xl">
          Page not found
        </h1>
        <p className="text-muted max-w-xl">
          The page you are looking for does not exist or has moved. Your medication list is safe: it
          lives in this browser, not on this page.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="bg-accent text-accent-fg hover:bg-accent-hover inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors"
          >
            <Icon name="shield" size={18} />
            Back to RxGuard
          </Link>
          <Link
            href="/privacy"
            className="border-line-strong text-fg hover:border-accent hover:text-accent inline-flex h-11 items-center rounded-xl border px-5 text-sm font-semibold transition-colors"
          >
            Privacy
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
