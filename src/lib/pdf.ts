import * as pdfjsLib from "pdfjs-dist";
// Vite bundles the worker as its own asset and gives us a same-origin URL —
// no CDN dependency at runtime, unlike the old app's jsDelivr fallback.
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function loadPdf(bytes: ArrayBuffer) {
  const task = pdfjsLib.getDocument({ data: bytes });
  return task.promise;
}

export async function renderPageToCanvas(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  maxWidth = 900
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = maxWidth / baseViewport.width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("مقدرتش أجهز الصفحة للرسم (canvas context)");

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}
