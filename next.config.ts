import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Data pages are dynamic (per-user authorization), so we keep the default
  // caching model rather than cacheComponents.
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
