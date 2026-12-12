// Copies the on-device OCR files (Tesseract.js worker, LSTM cores, English data) into public/ocr/<version>/,
// so screenshots are read with the app's own files and never a CDN. Runs before `dev`, `build` and
// `build:android`; the copies are not committed (see .gitignore).
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";

const version = JSON.parse(readFileSync("node_modules/tesseract.js/package.json", "utf8")).version;
const target = join("public", "ocr", version);
const files = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  // OEM "LSTM only": the worker picks one of these by the browser's WebAssembly features.
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "core/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "core/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "core/tesseract-core-relaxedsimd-lstm.wasm.js"],
];
// Stored unpacked: Android's packager unpacks ".gz" assets and drops the extension, so a .gz file would
// not be found in the APK. The web server may still compress it in transit.
const language = ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "lang/eng.traineddata"];

let copied = 0;
for (const [from, to] of files) {
  const destination = join(target, to);
  if (existsSync(destination) && statSync(destination).size === statSync(from).size) continue;
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(from, destination);
  copied += 1;
}
const languageTarget = join(target, language[1]);
if (!existsSync(languageTarget)) {
  mkdirSync(dirname(languageTarget), { recursive: true });
  writeFileSync(languageTarget, gunzipSync(readFileSync(language[0])));
  copied += 1;
}
console.log(`OCR files: ${copied} copied to ${target}`);
