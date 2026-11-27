"use client";

import { Button } from "@/components/ui/Button";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Icon } from "@/components/ui/Icon";
import { loadDemo } from "@/features/demo/lib/loadDemo";
import { useSceneSettings } from "@/lib/three/useSceneSettings";
import { navigateToTab } from "@/stores/uiStore";
import { motion, useInView } from "framer-motion";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { toast } from "sonner";

const PillScene = dynamic(() => import("./PillScene"), { ssr: false, loading: () => null });

const POINTS = [
  { icon: "network", text: "Checks every pair against FDA label text" },
  { icon: "lock", text: "Keys and data never leave your browser" },
  { icon: "clock", text: "Dose timeline, reminders and history" },
] as const;

export function Hero() {
  const settings = useSceneSettings();
  const sectionRef = useRef<HTMLElement>(null);
  // Stop the render loop while the hero is scrolled away (saves GPU and battery).
  const inView = useInView(sectionRef, { margin: "120px 0px" });

  const onDemo = () => {
    loadDemo();
    navigateToTab("interactions");
    toast.success("Demo list loaded", { description: "Explore sample results, no key needed." });
  };

  return (
    <section
      ref={sectionRef}
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden"
    >
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {settings.quality !== "off" ? (
          <ErrorBoundary fallback={() => null} area="3D scene">
            <PillScene settings={settings} active={inView} />
          </ErrorBoundary>
        ) : null}
      </div>
      {/* Solid scrim keeps text contrast high over the 3D scene. */}
      <div className="bg-bg/75 absolute inset-0 -z-10 md:hidden" aria-hidden="true" />

      <div className="mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl"
        >
          <p className="border-accent/40 bg-accent-soft text-accent inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold">
            <Icon name="sparkles" size={14} /> Open source · Local-first · Bring your own key
          </p>
          <h1
            id="hero-title"
            className="text-fg mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-6xl"
          >
            Know how your medicines <span className="text-accent">interact</span>.
          </h1>
          <p className="text-muted mt-5 max-w-xl text-lg text-pretty">
            RxGuard keeps your medication list, checks every combination against official FDA label
            text with the AI model you choose, and helps you stay on schedule. Built to prepare
            better questions for your pharmacist.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" icon="plus" onClick={() => navigateToTab("meds")}>
              Add medications
            </Button>
            <Button size="lg" icon="play" onClick={onDemo}>
              Try the demo
            </Button>
          </div>
          <ul className="mt-10 grid gap-3 sm:grid-cols-3">
            {POINTS.map((point) => (
              <li key={point.text} className="text-muted flex items-start gap-2 text-sm">
                <Icon name={point.icon} size={16} className="text-accent mt-0.5 shrink-0" />
                {point.text}
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}
