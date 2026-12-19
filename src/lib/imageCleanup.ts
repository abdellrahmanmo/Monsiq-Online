/**
 * Real, local, client-side scan cleanup — no AI, no API, just pixel math:
 * 1) grayscale, 2) auto-contrast stretch using the image's own 1st/99th
 *    percentile brightness as black/white points, 3) optional binarize
 *    (push toward pure black/white text on a white page). Good enough to
 *    make a phone photo of a worksheet look like a clean scan.
 */
export async function cleanupImage(
  file: File,
  opts: { binarize?: boolean; strength?: number } = {}
): Promise<Blob> {
  const { binarize = false, strength = 1 } = opts;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("مقدرش يجهّز canvas لتنظيف الصورة");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = imgData;
  const n = data.length / 4;

  // grayscale + histogram
  const gray = new Uint8ClampedArray(n);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const v = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = v;
    hist[Math.round(v)]++;
  }

  // 1st / 99th percentile as black/white points (auto-contrast stretch)
  const lowCut = n * 0.01;
  const highCut = n * 0.99;
  let cum = 0;
  let lo = 0;
  let hi = 255;
  for (let v = 0; v < 256; v++) {
    cum += hist[v];
    if (cum >= lowCut) {
      lo = v;
      break;
    }
  }
  cum = 0;
  for (let v = 255; v >= 0; v--) {
    cum += hist[v];
    if (cum >= n - highCut) {
      hi = v;
      break;
    }
  }
  if (hi <= lo) hi = lo + 1;

  for (let i = 0; i < n; i++) {
    let v = ((gray[i] - lo) / (hi - lo)) * 255;
    v = Math.max(0, Math.min(255, v));
    if (strength !== 1) v = 128 + (v - 128) * strength;
    v = Math.max(0, Math.min(255, v));
    if (binarize) v = v > 150 ? 255 : 0;
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
  }

  ctx.putImageData(imgData, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("فشل تصدير الصورة"))), "image/png");
  });
}
