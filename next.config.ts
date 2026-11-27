import type { NextConfig } from "next";

/**
 * RxGuard is a fully client-side app: it is exported as static files to `out/`
 * and has no API routes, server actions or backend of any kind.
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: false,
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
