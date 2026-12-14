// Builds the two Android editions with Gradle into dist/:
//   npm run apk            debug builds (debug key, for testing on your own phone)
//     kinsenas-debug.apk, kinsenas-capture-debug.apk
//   npm run apk:release    release builds signed with your key (android/keystore.properties), to hand out
//     kinsenas.apk, kinsenas-capture.apk
//   standard: installs from a file (no notification listener)
//   capture: payment-notification capture; Play Protect blocks it from a file, so install it with adb install -r
// Needs JDK 21 (JAVA_HOME) and the Android SDK (ANDROID_HOME or android/local.properties).
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";

const release = process.argv.includes("--release");
if (release && !existsSync("android/keystore.properties")) {
  console.error("No signing key set up: copy android/keystore.properties.example to android/keystore.properties and fill it in.");
  process.exit(1);
}
const kind = release ? "Release" : "Debug";
const tasks = `assembleStandard${kind} assembleCapture${kind}`;
const gradle = process.platform === "win32" ? `.\\gradlew.bat ${tasks}` : `./gradlew ${tasks}`;
const result = spawnSync(gradle, { cwd: "android", stdio: "inherit", shell: true });
if (result.status !== 0) process.exit(result.status ?? 1);

mkdirSync("dist", { recursive: true });
const folder = kind.toLowerCase();
const outputs = [
  [`android/app/build/outputs/apk/standard/${folder}/app-standard-${folder}.apk`, release ? "dist/kinsenas.apk" : "dist/kinsenas-debug.apk"],
  [`android/app/build/outputs/apk/capture/${folder}/app-capture-${folder}.apk`, release ? "dist/kinsenas-capture.apk" : "dist/kinsenas-capture-debug.apk"],
];
for (const [from, to] of outputs) {
  copyFileSync(from, to);
  console.log(`APK: ${to}`);
}
if (release) {
  // What the app looks for when it checks for updates (lib/domain/release.ts).
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  console.log(`\nTo publish: create a GitHub release tagged kinsenas-v${version} and attach both files, keeping these names.`);
}
