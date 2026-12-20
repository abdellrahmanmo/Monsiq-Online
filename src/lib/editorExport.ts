import { PDFDocument, rgb, degrees } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import arabicFontUrl from "../assets/fonts/cairo-arabic-700.woff?url";
import { PAGE_H, PAGE_W, type EditorPage } from "./editorTypes";

function rtl(text: string): string {
  return [...text].reverse().join("");
}

/**
 * pdf-lib's `rotate` option on drawImage/drawText rotates the element around
 * the (x, y) point you give it — i.e. the element's own bottom-left corner —
 * not around its center, and uses a counter-clockwise-positive angle in its
 * y-up coordinate space. The editor UI instead lets a teacher drag a
 * rotation handle in the usual screen sense (y-down, clockwise-positive),
 * centered on the element.
 *
 * To reproduce "rotate this element around its center, clockwise, by angle
 * θ" using pdf-lib's "rotate around (x,y), counter-clockwise" primitive:
 *   1. Flip the sign of θ (clockwise-in-y-down ≡ counter-clockwise-in-y-up
 *      for the same visual rotation, once X stays fixed and Y is mirrored).
 *   2. Instead of passing the element's bottom-left corner as (x, y),
 *      pre-rotate the corner-relative-to-center vector (-w/2, -h/2) by that
 *      same angle around the origin, and offset it from the true center.
 *      pdf-lib then rotates the (unrotated) rectangle around that corner,
 *      which — because the corner was itself placed at its *already
 *      rotated* position — reproduces a rotation around the rectangle's
 *      true center. Verified with an actual rendered round-trip test
 *      (see editorExport.test notes in the project's dev log) before
 *      relying on this in the real exporter.
 */
function cornerForCenterRotation(cx: number, cy: number, w: number, h: number, angleRad: number) {
  const dx = -w / 2;
  const dy = -h / 2;
  const rx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
  const ry = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);
  return { x: cx + rx, y: cy + ry };
}

export async function buildEditorPdf(pages: EditorPage[]): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  outDoc.registerFontkit(fontkit);
  const fontBytes = await fetch(arabicFontUrl).then((r) => r.arrayBuffer());
  const font = await outDoc.embedFont(fontBytes);

  for (const editorPage of pages) {
    const page = outDoc.addPage([PAGE_W, PAGE_H]);
    const sorted = [...editorPage.elements].sort((a, b) => a.zIndex - b.zIndex);

    for (const el of sorted) {
      // DOM: y grows downward, center-based. PDF: y grows upward.
      const cxPdf = el.x;
      const cyPdf = PAGE_H - el.y;
      // Clockwise-in-y-down visual rotation == counter-clockwise angle of
      // the same magnitude once re-expressed in pdf-lib's y-up space, so we
      // negate the DOM-authored degrees before feeding pdf-lib's own
      // (counter-clockwise-positive) `rotate`.
      const angleForPdfLib = -el.rotationDeg;
      const angleRad = (angleForPdfLib * Math.PI) / 180;
      const corner = cornerForCenterRotation(cxPdf, cyPdf, el.w, el.h, angleRad);

      if (el.type === "image") {
        const bytes = await fetch(el.src).then((r) => r.arrayBuffer());
        const isPng = el.src.startsWith("data:image/png");
        const img = isPng ? await outDoc.embedPng(bytes) : await outDoc.embedJpg(bytes);
        page.drawImage(img, {
          x: corner.x,
          y: corner.y,
          width: el.w,
          height: el.h,
          rotate: degrees(angleForPdfLib),
        });
      } else {
        const text = rtl(el.text);
        const textWidth = font.widthOfTextAtSize(text, el.fontSize);
        // right-align within the box, matching the editor's RTL text box
        page.drawText(text, {
          x: corner.x + (el.w - textWidth),
          y: corner.y + el.h / 2 - el.fontSize * 0.35,
          size: el.fontSize,
          font,
          color: hexToRgb(el.color),
          rotate: degrees(angleForPdfLib),
        });
      }
    }
  }

  return outDoc.save();
}

function hexToRgb(hex: string) {
  const m = hex.replace("#", "");
  const r = parseInt(m.substring(0, 2), 16) / 255;
  const g = parseInt(m.substring(2, 4), 16) / 255;
  const b = parseInt(m.substring(4, 6), 16) / 255;
  return rgb(r, g, b);
}
