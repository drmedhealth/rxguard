import { Providers } from "@/components/layout/Providers";
import { SITE_URL } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const description =
  "Open-source, local-first medication manager and drug interaction checker. Grounded in NIH RxNorm and FDA label data, powered by the AI model you choose. Not medical advice.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "RxGuard: AI medication manager & interaction checker",
    template: "%s · RxGuard",
  },
  description,
  applicationName: "RxGuard",
  keywords: [
    "drug interactions",
    "medication manager",
    "RxNorm",
    "openFDA",
    "pill reminder",
    "BYOK",
    "open source",
  ],
  authors: [{ name: "RxGuard contributors" }],
  openGraph: {
    type: "website",
    siteName: "RxGuard",
    title: "RxGuard: know how your medicines interact",
    description,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "RxGuard", description },
  // No site-wide robots tag: pages are indexable by default and the 404 page
  // sets its own noindex, so the two never conflict.
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f5f3" },
    { media: "(prefers-color-scheme: dark)", color: "#060d0a" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // next-themes sets the theme class before paint; suppress the expected attribute mismatch.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
