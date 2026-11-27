"use client";

import { useEffect } from "react";

/**
 * Registers the offline app-shell service worker (out/sw.js, generated at
 * build time). Only in production builds: `next dev` has no sw.js.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error: unknown) => {
      console.warn("[sw] registration failed", error);
    });
  }, []);
  return null;
}
