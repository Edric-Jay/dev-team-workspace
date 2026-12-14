import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

/* The app version (package.json) is built in, so the Android app can tell when a newer release exists. */
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

/* `npm run build:android` sets KINSENAS_TARGET=android: a static export into out/ that the Android app bundles. */
const android = process.env.KINSENAS_TARGET === "android";

const nextConfig: NextConfig = {
  ...(android ? { output: "export" as const, images: { unoptimized: true } } : {}),
  allowedDevOrigins: ["127.0.0.1"],
  env: { NEXT_PUBLIC_APP_VERSION: version },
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
