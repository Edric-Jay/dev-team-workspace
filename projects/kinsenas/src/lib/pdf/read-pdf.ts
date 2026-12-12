import type { PdfTextItem } from "@/lib/domain/pdf-table";

/**
 * Reads the positioned text of a PDF in the browser with pdf.js. The file never leaves the device, which also
 * makes it work in the Android app's static export. pdf.js is imported here only, and this module is imported
 * with `import()` when a PDF is picked, so the rest of the app does not carry it.
 */

export type PdfReadResult =
  | { ok: true; items: PdfTextItem[]; pages: number }
  | { ok: false; reason: "password" | "wrong-password" | "no-text" | "unreadable"; message: string };

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");

let loading: Promise<PdfJs> | null = null;

/** Loads pdf.js once. A failed load (offline before the chunk was cached, a worker that would not start) is not kept, so the next pick tries again. */
function loadPdfJs(): Promise<PdfJs> {
  loading ??= import("pdfjs-dist/legacy/build/pdf.mjs")
    .then((pdfjs) => {
      if (!pdfjs.GlobalWorkerOptions.workerPort) {
        // Turbopack bundles the worker from this `new URL(..., import.meta.url)` and emits it as a static file,
        // which the static export copies too. The legacy build also runs in older Android WebViews.
        pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url), {
          type: "module",
        });
      }
      return pdfjs;
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}

/** The password, when given, is used for this call only and is not stored. */
export async function readPdfTextItems(bytes: ArrayBuffer, password?: string): Promise<PdfReadResult> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    password: password || undefined,
    disableFontFace: true,
    useSystemFonts: false,
  });
  try {
    let document: Awaited<typeof task.promise>;
    try {
      document = await task.promise;
    } catch (error) {
      const named = error as { name?: string; code?: number };
      if (named?.name === "PasswordException") {
        // pdf.js: code 1 = a password is needed, code 2 = the password was wrong.
        return named.code === 2
          ? { ok: false, reason: "wrong-password", message: "That password did not open the PDF. Try again." }
          : { ok: false, reason: "password", message: "This PDF is protected. Enter its password to read it." };
      }
      return { ok: false, reason: "unreadable", message: "This file could not be read as a PDF." };
    }

    const items: PdfTextItem[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const height = page.getViewport({ scale: 1 }).height;
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        items.push({ str: item.str, x: item.transform[4], y: height - item.transform[5], width: item.width, page: pageNumber });
      }
      page.cleanup();
    }
    if (items.length === 0) {
      return {
        ok: false,
        reason: "no-text",
        message: "This PDF has no text to read. It may be a scan or a photo. Export the statement again as a text PDF or a CSV.",
      };
    }
    return { ok: true, items, pages: document.numPages };
  } finally {
    // Frees the loading task and its document on every path (opened, password, unreadable, no text, a page
    // that throws); a worker given through workerPort stays alive for the next file.
    void task.destroy();
  }
}
