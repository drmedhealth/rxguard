import { PageShell, Prose } from "@/components/layout/PageShell";
import { Icon, type IconName } from "@/components/ui/Icon";
import { CopyButton } from "@/features/support/components/CopyButton";
import { qrPath } from "@/features/support/lib/qr";
import { PRODUCTION_URL, REPO_URL } from "@/lib/site";
import { isPlaceholderLink, SUPPORT } from "@/lib/support";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Support the project",
  description:
    "RxGuard is free and open source. If it helps you, you can support hosting and development.",
  alternates: { canonical: "/support" },
};

const LINKS: Array<{ href: string; label: string; icon: IconName }> = [
  { href: SUPPORT.githubSponsors, label: "GitHub Sponsors", icon: "github" },
  { href: SUPPORT.kofi, label: "Ko-fi", icon: "heart" },
  { href: SUPPORT.buyMeACoffee, label: "Buy Me a Coffee", icon: "heart" },
];

function QrCode({ value, label }: { value: string; label: string }) {
  const { size, path } = qrPath(value);
  const margin = 2;
  return (
    // Solid black on white keeps the code scannable in both themes.
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-margin} ${-margin} ${size + margin * 2} ${size + margin * 2}`}
      className="h-40 w-40 rounded-lg"
      shapeRendering="crispEdges"
    >
      <rect
        x={-margin}
        y={-margin}
        width={size + margin * 2}
        height={size + margin * 2}
        fill="#ffffff"
      />
      <path d={path} fill="#000000" />
    </svg>
  );
}

function Address({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <section
      aria-labelledby={`${name}-title`}
      className="border-line bg-surface-solid flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center"
    >
      <QrCode value={value} label={`QR code for the ${name} address`} />
      <div className="min-w-0 flex-1">
        <h2 id={`${name}-title`} className="text-fg text-lg font-semibold">
          {name}
        </h2>
        <p className="text-muted mt-1 text-sm">{note}</p>
        <p className="text-fg bg-surface-2 mt-3 rounded-lg px-3 py-2 font-mono text-xs break-all">
          {value}
        </p>
        <div className="mt-3">
          <CopyButton text={value} label={`Copy ${name} address`} />
        </div>
      </div>
    </section>
  );
}

export default function SupportPage() {
  const links = LINKS.filter((link) => !isPlaceholderLink(link.href));
  return (
    <PageShell>
      <h1 className="text-fg text-3xl font-semibold tracking-tight sm:text-4xl">Support RxGuard</h1>
      <div className="mt-6">
        <Prose>
          <p>
            RxGuard is free and open source, and it always will be. There are no accounts and no
            ads, and you use your own AI key, so nothing about the app depends on donations.
          </p>
          <p>
            If it has been useful to you or someone you care for, a contribution helps pay for
            hosting and gives time for new features, fixes and safety reviews. Thank you, whether
            you donate, star the repository or simply tell a friend.
          </p>
        </Prose>
      </div>

      <ul className="mt-8 flex flex-wrap gap-3">
        {links.map((link) => (
          <li key={link.label}>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="bg-accent text-accent-fg hover:bg-accent-hover inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors"
            >
              <Icon name={link.icon} size={18} />
              {link.label}
            </a>
          </li>
        ))}
        <li>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="border-line-strong text-fg hover:border-accent hover:text-accent inline-flex h-11 items-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-colors"
          >
            <Icon name="star" size={18} />
            Star on GitHub
          </a>
        </li>
      </ul>

      <h2 className="text-fg mt-12 text-xl font-semibold tracking-tight">Cryptocurrency</h2>
      <div
        role="note"
        className="border-moderate/40 bg-moderate-soft text-fg mt-4 flex gap-3 rounded-xl border p-4 text-sm"
      >
        <Icon name="alert" className="text-moderate mt-0.5 shrink-0" />
        <p>
          Only send to the addresses shown on the official site (
          {PRODUCTION_URL.replace("https://", "")}) or the official GitHub repo (
          {REPO_URL.replace("https://", "")}). Forks may change them.
        </p>
      </div>
      <div className="mt-4 flex flex-col gap-4">
        <Address
          name="Bitcoin (BTC)"
          value={SUPPORT.btc}
          note="Native SegWit (bc1) address. Send bitcoin on the Bitcoin network only."
        />
        <Address
          name="Ethereum (ETH)"
          value={SUPPORT.eth}
          note="Send ETH on Ethereum mainnet only. Do not send from other networks or exchanges that use a different chain."
        />
      </div>
    </PageShell>
  );
}
