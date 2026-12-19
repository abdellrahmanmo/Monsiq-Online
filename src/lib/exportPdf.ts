import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import arabicFontUrl from "../assets/fonts/cairo-arabic-700.woff?url";

function hexToRgb(hex: string) {
  const m = hex.replace("#", "");
  const r = parseInt(m.substring(0, 2), 16) / 255;
  const g = parseInt(m.substring(2, 4), 16) / 255;
  const b = parseInt(m.substring(4, 6), 16) / 255;
  return rgb(r, g, b);
}

/**
 * pdf-lib draws glyphs in the order the string gives them, left to right.
 * Arabic shaping (which letter-form joins to which) is handled for us by
 * fontkit, but overall right-to-left ordering is not — so a plain Arabic
 * string comes out mirrored. Reversing the whole string fixes a pure-Arabic
 * line; it is NOT correct for a line that mixes Arabic with numbers/Latin
 * (a real bidi algorithm would be needed for that). Good enough for the
 * short, Arabic-only labels this export draws; flagged here so it isn't
 * mistaken for full bidi support.
 */
function rtl(text: string): string {
  return [...text].reverse().join("");
}

/**
 * Builds the final, downloadable worksheet PDF: a branded cover page, then
 * the teacher's selected pages copied from the original file, each stamped
 * with a thin footer bar (page number + the project name) so the exported
 * file is never just the raw source pages with nothing added.
 */
export type CoverTemplate = "banner" | "stripe" | "frame";

export async function buildExportPdf(opts: {
  sourceBytes: ArrayBuffer;
  selectedPages: number[]; // 1-indexed, in the order they should appear
  title: string;
  accentHex: string;
  template?: CoverTemplate;
}): Promise<Uint8Array> {
  const { sourceBytes, selectedPages, title, accentHex, template = "banner" } = opts;
  if (selectedPages.length === 0) throw new Error("لازم تختار صفحة واحدة على الأقل قبل التصدير");

  const srcDoc = await PDFDocument.load(sourceBytes);
  const outDoc = await PDFDocument.create();
  outDoc.registerFontkit(fontkit);

  const fontBytes = await fetch(arabicFontUrl).then((r) => r.arrayBuffer());
  const font = await outDoc.embedFont(fontBytes);
  const accent = hexToRgb(accentHex);

  // Cover page — layout mirrors the three on-screen header templates.
  const cover = outDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = cover.getSize();

  function rightAligned(text: string, y: number, size: number, color = rgb(0.15, 0.15, 0.15)) {
    const t = rtl(text);
    cover.drawText(t, { x: width - 40 - font.widthOfTextAtSize(t, size), y, size, font, color });
  }
  function centered(text: string, y: number, size: number, color = rgb(0.15, 0.15, 0.15)) {
    const t = rtl(text);
    const w = font.widthOfTextAtSize(t, size);
    cover.drawText(t, { x: (width - w) / 2, y, size, font, color });
  }

  if (template === "stripe") {
    cover.drawRectangle({ x: width - 14, y: 0, width: 14, height, color: accent });
    rightAligned(title || "مذكرة", height - 100, 30, accent);
    rightAligned(`عدد الصفحات: ${selectedPages.length}`, height - 140, 14);
  } else if (template === "frame") {
    cover.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: accent, borderWidth: 3, color: rgb(1, 1, 1) });
    centered(title || "مذكرة", height - 160, 30, accent);
    centered(`عدد الصفحات: ${selectedPages.length}`, height - 200, 14);
  } else {
    // "banner"
    cover.drawRectangle({ x: 0, y: height - 140, width, height: 140, color: accent });
    rightAligned(title || "مذكرة", height - 90, 28, rgb(1, 1, 1));
    rightAligned(`عدد الصفحات: ${selectedPages.length}`, height - 180, 14);
  }

  rightAligned("أُنشئت بواسطة منسّق — Monsiq", 40, 10, rgb(0.5, 0.5, 0.5));

  // Copy the selected source pages in the chosen order, each with a footer.
  const copied = await outDoc.copyPages(
    srcDoc,
    selectedPages.map((p) => p - 1)
  );
  copied.forEach((page, i) => {
    outDoc.addPage(page);
    const { width: w } = page.getSize();
    page.drawRectangle({ x: 0, y: 0, width: w, height: 24, color: rgb(0.95, 0.96, 0.98) });
    const footerText = rtl(`${title} — صفحة ${i + 1} من ${copied.length}`);
    page.drawText(footerText, {
      x: w - 16 - font.widthOfTextAtSize(footerText, 9),
      y: 7,
      size: 9,
      font,
      color: rgb(0.35, 0.4, 0.46),
    });
  });

  return outDoc.save();
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
