/**
 * Reads screenshots with Tesseract.js on this device. The engine, its worker and the English data are the
 * app's own files under /ocr/ (copied by scripts/copy-ocr-assets.mjs): nothing is fetched from a CDN and the
 * image never leaves the device. Loaded only when a screenshot is picked.
 */
import type { Worker } from "tesseract.js";
import type { ScreenWord } from "@/lib/domain/statement-screenshot";
import { isGreenText, keepTileWords, tilesFor, type Box } from "./tiles";

/** Must match node_modules/tesseract.js; a test checks it. */
export const OCR_VERSION = "7.0.0";

export type ReadProgress = { image: number; images: number; tile: number; tiles: number };

export type ReadResult = { ok: true; words: ScreenWord[] } | { ok: false; message: string };

/** Text reads best at about phone-screenshot size: small images are enlarged, very wide ones reduced. */
function scaleFor(width: number): number {
  const target = Math.min(Math.max(width, 1080), 1600);
  return target / width;
}

type TesseractWord = { text: string; confidence: number; bbox: Box };

function wordsOf(data: { blocks?: { paragraphs: { lines: { words: TesseractWord[] }[] }[] }[] | null }): TesseractWord[] {
  const words: TesseractWord[] = [];
  for (const block of data.blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) words.push(...line.words);
    }
  }
  return words;
}

const AMOUNT_WORD = /\d[.,]\d{2}$/;

export async function readScreenshots(files: File[], onProgress?: (progress: ReadProgress) => void): Promise<ReadResult> {
  let worker: Worker | null = null;
  try {
    const Tesseract = await import("tesseract.js");
    const base = new URL(`/ocr/${OCR_VERSION}/`, window.location.origin).href;
    worker = await Tesseract.createWorker("eng", Tesseract.OEM.LSTM_ONLY, {
      workerPath: `${base}worker.min.js`,
      corePath: `${base}core`,
      langPath: `${base}lang`,
      gzip: false,
      cacheMethod: "none",
    });
    await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT, preserve_interword_spaces: "1" });
    const reader = worker;

    const words: ScreenWord[] = [];
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return { ok: false, message: "This browser can't read images here." };

    for (const [page, file] of files.entries()) {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        return { ok: false, message: `${file.name} is not an image this browser can open.` };
      }
      const scale = scaleFor(bitmap.width);
      const width = Math.round(bitmap.width * scale);
      const height = Math.round(bitmap.height * scale);
      const tiles = tilesFor(height);
      for (const tile of tiles) {
        onProgress?.({ image: page + 1, images: files.length, tile: tile.index + 1, tiles: tiles.length });
        const tileHeight = tile.bottom - tile.top;
        canvas.width = width;
        canvas.height = tileHeight;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, tileHeight);
        // Draw only this band of the source image, so a very tall screenshot never needs one huge canvas.
        context.drawImage(bitmap, 0, tile.top / scale, bitmap.width, tileHeight / scale, 0, 0, width, tileHeight);
        const { data } = await reader.recognize(canvas, {}, { blocks: true, text: false });
        const read = wordsOf(data as Parameters<typeof wordsOf>[0])
          .filter((word) => word.text.trim() !== "")
          .map((word) => {
            const box = word.bbox;
            let green: boolean | null | undefined;
            if (AMOUNT_WORD.test(word.text)) {
              const w = Math.max(1, box.x1 - box.x0);
              const h = Math.max(1, box.y1 - box.y0);
              green = isGreenText(context.getImageData(box.x0, box.y0, w, h).data, w, h);
            }
            return { text: word.text, confidence: word.confidence, page, x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, green };
          });
        words.push(...keepTileWords(read, tile, tiles));
      }
      bitmap.close();
    }
    return { ok: true, words };
  } catch {
    return { ok: false, message: "The screenshot reader could not start. Pick the files again." };
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
  }
}
