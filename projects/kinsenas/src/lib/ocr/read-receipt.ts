/**
 * Reads a receipt photo with Tesseract.js on this device (see worker.ts). The photo is cleaned up first
 * (sized for OCR, greyscale, contrast stretched) because phone photos of thermal paper are often grey and dim.
 * Loaded only when a photo is picked; the photo is not kept.
 */
import type { ReceiptLine } from "@/lib/domain/receipt";
import { stretchContrast } from "./tiles";
import { createOcrWorker } from "./worker";

export type ReceiptReadResult = { ok: true; lines: ReceiptLine[] } | { ok: false; message: string };

/** The longest side the photo is drawn at: enough for small print, small enough to read quickly on a phone. */
const LONGEST_SIDE = 2200;
const SHORTEST_WIDTH = 1000;

export async function readReceiptPhoto(file: File, onProgress?: (share: number) => void): Promise<ReceiptReadResult> {
  let bitmap: ImageBitmap;
  try {
    // Turns the photo upright from its camera orientation.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return {
      ok: false,
      message: /heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
        ? "HEIC photos can't be opened here. Take the photo again with the camera button, or save it as JPEG."
        : `${file.name || "This file"} is not a photo this browser can open.`,
    };
  }
  const scale = Math.min(LONGEST_SIDE / Math.max(bitmap.width, bitmap.height), Math.max(1, SHORTEST_WIDTH / bitmap.width));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return { ok: false, message: "This browser can't read photos here." };
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = context.getImageData(0, 0, width, height);
  stretchContrast(image.data);
  context.putImageData(image, 0, 0);

  let worker: Awaited<ReturnType<typeof createOcrWorker>> | null = null;
  try {
    onProgress?.(0.1);
    // One uniform block: keeps each item and its right-aligned amount on one line (auto and single-column
    // layouts drop the amount column as a separate region).
    worker = await createOcrWorker((psm) => psm.SINGLE_BLOCK);
    onProgress?.(0.3);
    const { data } = await worker.recognize(canvas, {}, { blocks: true, text: false });
    onProgress?.(1);
    const lines: ReceiptLine[] = [];
    for (const block of data.blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) lines.push({ text: line.text.replace(/\s+/g, " ").trim(), confidence: line.confidence });
      }
    }
    return { ok: true, lines };
  } catch {
    return { ok: false, message: "The receipt reader could not start. Try again." };
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
  }
}
