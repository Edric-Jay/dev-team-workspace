/**
 * Starts Tesseract.js with the app's own OCR files under /ocr/ (copied by scripts/copy-ocr-assets.mjs): the
 * engine, its worker and the English data never come from a CDN, and images never leave the device.
 */
import type { PSM, Worker } from "tesseract.js";

/** Must match node_modules/tesseract.js; a test checks it. */
export const OCR_VERSION = "7.0.0";

export async function createOcrWorker(pageSegmentation: (psm: typeof PSM) => PSM): Promise<Worker> {
  const Tesseract = await import("tesseract.js");
  const base = new URL(`/ocr/${OCR_VERSION}/`, window.location.origin).href;
  const worker = await Tesseract.createWorker("eng", Tesseract.OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}core`,
    langPath: `${base}lang`,
    // Stored unpacked: Android's packager unpacks ".gz" assets and drops the extension.
    gzip: false,
    cacheMethod: "none",
  });
  await worker.setParameters({ tessedit_pageseg_mode: pageSegmentation(Tesseract.PSM), preserve_interword_spaces: "1" });
  return worker;
}
