import type { NextConfig } from "next";

// Cache Components stays off: pages read the CMS (which checks draft mode) and live vote counts on each request.
const nextConfig: NextConfig = {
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
