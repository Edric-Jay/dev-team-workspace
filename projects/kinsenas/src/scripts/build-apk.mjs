// Builds the two Android editions with Gradle into dist/:
//   kinsenas-debug.apk          standard: installs from a file (no notification listener)
//   kinsenas-capture-debug.apk  with payment-notification capture: install over USB with adb
// Needs JDK 21 (JAVA_HOME) and the Android SDK (ANDROID_HOME or android/local.properties).
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const tasks = "assembleStandardDebug assembleCaptureDebug";
const gradle = process.platform === "win32" ? `.\\gradlew.bat ${tasks}` : `./gradlew ${tasks}`;
const result = spawnSync(gradle, { cwd: "android", stdio: "inherit", shell: true });
if (result.status !== 0) process.exit(result.status ?? 1);
mkdirSync("dist", { recursive: true });
copyFileSync("android/app/build/outputs/apk/standard/debug/app-standard-debug.apk", "dist/kinsenas-debug.apk");
copyFileSync("android/app/build/outputs/apk/capture/debug/app-capture-debug.apk", "dist/kinsenas-capture-debug.apk");
console.log("APK: dist/kinsenas-debug.apk (standard)");
console.log("APK: dist/kinsenas-capture-debug.apk (notification capture; install with adb install -r)");
