import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import arabicFontUrl from "../assets/fonts/cairo-arabic-700.woff?url";
import type { AiInfographicResult } from "./ai";

const PAGE_W = 595.28;
const PAGE_H = 841.89;

const COLOR_MAP: Record<string, { r: number; g: number; b: number }> = {
  blue: { r: 0.14, g: 0.45, b: 0.86 },
  sky: { r: 0.03, g: 0.56, b: 0.85 },
  green: { r: 0.08, g: 0.6, b: 0.42 },
  emerald: { r: 0.02, g: 0.59, b: 0.41 },
  amber: { r: 0.85, g: 0.6, b: 0.1 },
  orange: { r: 0.9, g: 0.45, b: 0.1 },
  red: { r: 0.8, g: 0.2, b: 0.2 },
  purple: { r: 0.5, g: 0.25, b: 0.75 },
  pink: { r: 0.85, g: 0.3, b: 0.55 },
};

function accentColor(name: string) {
  const c = COLOR_MAP[name?.toLowerCase()] ?? COLOR_MAP.blue;
  return rgb(c.r, c.g, c.b);
}

function rtl(text: string): string {
  return [...text].reverse().join("");
}

// Very small word-wrap for right-aligned Arabic text blocks.
function wrapText(text: string, font: ReturnType<PDFDocument["embedFont"]> extends Promise<infer F> ? F : never, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? current + " " + word : word;
    const width = font.widthOfTextAtSize(candidate, size);
    if (width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function buildInfographicPdf(data: AiInfographicResult): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = await fetch(arabicFontUrl).then((r) => r.arrayBuffer());
  const font = await doc.embedFont(fontBytes);

  const page = doc.addPage([PAGE_W, PAGE_H]);
  const margin = 40;
  const contentWidth = PAGE_W - margin * 2;
  const accent = accentColor(data.accent);

  // header band
  page.drawRectangle({ x: 0, y: PAGE_H - 110, width: PAGE_W, height: 110, color: accent });
  const titleLines = wrapText(rtl(data.title), font, 26, contentWidth);
  titleLines.forEach((line, i) => {
    page.drawText(line, {
      x: PAGE_W - margin - font.widthOfTextAtSize(line, 26),
      y: PAGE_H - 50 - i * 30,
      size: 26,
      font,
      color: rgb(1, 1, 1),
    });
  });
  if (data.subtitle) {
    const subLine = rtl(data.subtitle);
    page.drawText(subLine, {
      x: PAGE_W - margin - font.widthOfTextAtSize(subLine, 13),
      y: PAGE_H - 95,
      size: 13,
      font,
      color: rgb(1, 1, 1),
    });
  }

  let y = PAGE_H - 150;
  const sectionGap = 14;

  for (const section of data.sections) {
    // section card background
    const pointLines: string[][] = section.points.map((p) => wrapText(rtl("• " + p), font, 11, contentWidth - 20));
    const totalLines = pointLines.reduce((a, l) => a + l.length, 0);
    const cardHeight = 34 + totalLines * 16 + 14;

    if (y - cardHeight < margin) {
      // new page if content overflows (keeps export usable for longer content)
      y = PAGE_H - margin;
      doc.addPage([PAGE_W, PAGE_H]);
    }

    const cardTop = y;
    const pageRef = doc.getPages()[doc.getPageCount() - 1];
    pageRef.drawRectangle({
      x: margin,
      y: cardTop - cardHeight,
      width: contentWidth,
      height: cardHeight,
      color: rgb(0.97, 0.97, 0.98),
      borderColor: accent,
      borderWidth: 1,
    });
    pageRef.drawRectangle({ x: margin, y: cardTop - cardHeight, width: 5, height: cardHeight, color: accent });

    const heading = rtl(section.heading);
    pageRef.drawText(heading, {
      x: margin + contentWidth - 16 - font.widthOfTextAtSize(heading, 15),
      y: cardTop - 24,
      size: 15,
      font,
      color: accent,
    });

    let py = cardTop - 44;
    for (const lines of pointLines) {
      for (const line of lines) {
        pageRef.drawText(line, {
          x: margin + contentWidth - 20 - font.widthOfTextAtSize(line, 11),
          y: py,
          size: 11,
          font,
          color: rgb(0.2, 0.22, 0.26),
        });
        py -= 16;
      }
    }

    y = cardTop - cardHeight - sectionGap;
  }

  if (data.summary) {
    const lastPage = doc.getPages()[doc.getPageCount() - 1];
    const summaryLines = wrapText(rtl(data.summary), font, 11, contentWidth);
    let sy = Math.max(y, margin + summaryLines.length * 16 + 10) - 10;
    for (const line of summaryLines) {
      lastPage.drawText(line, {
        x: margin + contentWidth - font.widthOfTextAtSize(line, 11),
        y: sy,
        size: 11,
        font,
        color: rgb(0.35, 0.35, 0.4),
      });
      sy -= 16;
    }
  }

  return doc.save();
}
