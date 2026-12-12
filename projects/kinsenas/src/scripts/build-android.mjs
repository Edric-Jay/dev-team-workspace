// Builds the static export and copies it into the Android project.
// Usage: npm run build:android   (then: npm run apk, or open android/ in Android Studio)
import { spawnSync } from "node:child_process";

function run(command, env = {}) {
  const result = spawnSync(command, { stdio: "inherit", shell: true, env: { ...process.env, ...env } });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("node scripts/copy-ocr-assets.mjs");
run("npx next build", { KINSENAS_TARGET: "android" });
run("npx cap sync android");
