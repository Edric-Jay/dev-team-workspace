// Builds android/app/build/outputs/apk/debug/app-debug.apk with Gradle.
// Needs JDK 21 (JAVA_HOME) and the Android SDK (ANDROID_HOME or android/local.properties).
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const gradle = process.platform === "win32" ? ".\\gradlew.bat assembleDebug" : "./gradlew assembleDebug";
const result = spawnSync(gradle, { cwd: "android", stdio: "inherit", shell: true });
if (result.status !== 0) process.exit(result.status ?? 1);
mkdirSync("dist", { recursive: true });
copyFileSync("android/app/build/outputs/apk/debug/app-debug.apk", "dist/kinsenas-debug.apk");
console.log("APK: dist/kinsenas-debug.apk");
