// Copies the Tesseract.js worker + WASM engine into /public so the app
// loads them from our own origin instead of tesseract.js's jsDelivr default
// (see src/lib/ocr.ts for why). Runs automatically after `npm install`.
const fs = require("fs");
const path = require("path");

const pairs = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
  ["tesseract.js-core/tesseract-core-simd-lstm.wasm", "tesseract-core-simd-lstm.wasm"],
];

const destDir = path.join(__dirname, "..", "public", "tesseract");
fs.mkdirSync(destDir, { recursive: true });

for (const [src, destName] of pairs) {
  const srcPath = path.join(__dirname, "..", "node_modules", src);
  const destPath = path.join(destDir, destName);
  if (!fs.existsSync(srcPath)) {
    console.warn(`[ocr-assets] missing ${srcPath}, skipping (OCR worker may fall back to CDN)`);
    continue;
  }
  fs.copyFileSync(srcPath, destPath);
}
console.log("[ocr-assets] copied Tesseract worker/engine into public/tesseract");
