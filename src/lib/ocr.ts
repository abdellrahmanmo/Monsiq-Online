import { createWorker, type Worker } from "tesseract.js";

/**
 * Lazy, on-demand OCR — nothing loads until a teacher actually searches.
 * This is the fix for the old app's biggest performance complaint: there,
 * Tesseract auto-started ~1.2s after opening any project, burning CPU/memory
 * before anyone asked for search. Here the worker is only created the first
 * time ocrPage() is called, and it's reused after that.
 */
let worker: Worker | null = null;
let workerPromise: Promise<Worker> | null = null;

async function getWorker(): Promise<Worker> {
  if (worker) return worker;
  if (!workerPromise) {
    // Worker script + WASM engine are served from our own /public/tesseract
    // (copied from node_modules at build time — see package.json's
    // "postinstall"), not tesseract.js's jsDelivr default. Caught this by
    // actually running OCR in a browser before shipping it: with the
    // defaults it silently tries to importScripts() from jsDelivr, which is
    // exactly the CDN dependency this whole rebuild is trying to get away
    // from, and fails hard in any network-restricted environment.
    //
    // Language *data* (ara.traineddata / eng.traineddata, tens of MB each)
    // is still fetched from tesseract.js's default CDN on first use — that's
    // too large to bundle in the repo. To make OCR fully offline, download
    // those files yourself and point langPath at wherever you host them.
    workerPromise = createWorker("ara+eng", 1, {
      workerPath: "/tesseract/worker.min.js",
      corePath: "/tesseract/tesseract-core-simd-lstm.wasm.js",
    }).then((w) => {
      worker = w;
      return w;
    });
  }
  return workerPromise;
}

export async function ocrCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const w = await getWorker();
  const {
    data: { text },
  } = await w.recognize(canvas);
  return text;
}

export async function terminateOcr() {
  if (worker) {
    await worker.terminate();
    worker = null;
    workerPromise = null;
  }
}
