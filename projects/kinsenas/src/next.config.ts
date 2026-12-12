import type { NextConfig } from "next";

/* `npm run build:android` sets KINSENAS_TARGET=android: a static export into out/ that the Android app bundles. */
const android = process.env.KINSENAS_TARGET === "android";

const nextConfig: NextConfig = {
  ...(android ? { output: "export" as const, images: { unoptimized: true } } : {}),
  allowedDevOrigins: ["127.0.0.1"],
  /* The workspace reads the signed-in session and today's calendar date, so pages stay dynamic. */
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
