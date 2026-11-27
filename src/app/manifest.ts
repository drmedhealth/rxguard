import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RxGuard",
    short_name: "RxGuard",
    description: "Local-first medication manager and drug interaction checker.",
    start_url: "/",
    display: "standalone",
    background_color: "#060d0a",
    theme_color: "#047857",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
