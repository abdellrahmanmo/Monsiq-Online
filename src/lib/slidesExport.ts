import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import arabicFontUrl from "../assets/fonts/cairo-arabic-700.woff?url";

// Landscape A4 — reads like an actual slide, not a printed worksheet page.
const SLIDE_W = 841.89;
const SLIDE_H = 595.28;

export type SlideFrame = "card" | "band" | "corners";

export interface SlideQuestion {
  text: string;
  subject?: string | null;
  lesson?: string | null;
  difficulty?: string;
}

function hexToRgb(hex: string) {
  const m = hex.replace("#", "");
  const r = parseInt(m.substring(0, 2), 16) / 255;
  const g = parseInt(m.substring(2, 4), 16) / 255;
  const b = parseInt(m.substring(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function rtl(text: string): string {
  return [...text].reverse().join("");
}

function wrapText(text: string, font: any, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? current + " " + word : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Builds a landscape "slide deck" PDF — one question per slide, each inside
 * a real decorative frame (not just a line of text): a centered glass-like
 * card, a top color band with a title strip, or ornamental corner brackets,
 * depending on `frame`. Picked per-deck so a whole deck stays consistent.
 */
export async function buildSlidesPdf(
  questions: SlideQuestion[],
  opts: { accentHex: string; frame: SlideFrame; deckTitle?: string }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = await fetch(arabicFontUrl).then((r) => r.arrayBuffer());
  const font = await doc.embedFont(fontBytes);
  const accent = hexToRgb(opts.accentHex);
  const dark = rgb(0.1, 0.12, 0.16);
  const paper = rgb(0.99, 0.99, 1);

  // Title slide
  const titlePage = doc.addPage([SLIDE_W, SLIDE_H]);
  titlePage.drawRectangle({ x: 0, y: 0, width: SLIDE_W, height: SLIDE_H, color: dark });
  titlePage.drawRectangle({ x: 0, y: SLIDE_H / 2 - 2, width: SLIDE_W, height: 4, color: accent });
  const deckTitle = rtl(opts.deckTitle || "مجموعة أسئلة");
  const titleSize = 34;
  titlePage.drawText(deckTitle, {
    x: (SLIDE_W - font.widthOfTextAtSize(deckTitle, titleSize)) / 2,
    y: SLIDE_H / 2 + 24,
    size: titleSize,
    font,
    color: rgb(1, 1, 1),
  });
  const subLine = rtl(`${questions.length} سؤال`);
  titlePage.drawText(subLine, {
    x: (SLIDE_W - font.widthOfTextAtSize(subLine, 15)) / 2,
    y: SLIDE_H / 2 - 36,
    size: 15,
    font,
    color: accent,
  });

  questions.forEach((q, i) => {
    const page = doc.addPage([SLIDE_W, SLIDE_H]);
    drawFrame(page, { font, accent, dark, paper, frame: opts.frame, index: i, total: questions.length, q });
  });

  return doc.save();

  function drawFrame(
    page: ReturnType<typeof doc.addPage>,
    p: {
      font: typeof font;
      accent: ReturnType<typeof rgb>;
      dark: ReturnType<typeof rgb>;
      paper: ReturnType<typeof rgb>;
      frame: SlideFrame;
      index: number;
      total: number;
      q: SlideQuestion;
    }
  ) {
    const margin = 50;
    const contentW = SLIDE_W - margin * 2;
    const label = p.q.subject || p.q.lesson ? `${p.q.subject ?? ""} ${p.q.lesson ? "· " + p.q.lesson : ""}`.trim() : "";
    const numberLabel = rtl(`${p.index + 1} / ${p.total}`);

    if (p.frame === "band") {
      page.drawRectangle({ x: 0, y: 0, width: SLIDE_W, height: SLIDE_H, color: p.paper });
      page.drawRectangle({ x: 0, y: SLIDE_H - 90, width: SLIDE_W, height: 90, color: p.accent });
      const bandLabel = rtl(label || "سؤال");
      page.drawText(bandLabel, {
        x: SLIDE_W - margin - p.font.widthOfTextAtSize(bandLabel, 16),
        y: SLIDE_H - 55,
        size: 16,
        font: p.font,
        color: rgb(1, 1, 1),
      });
      page.drawText(numberLabel, { x: margin, y: SLIDE_H - 55, size: 14, font: p.font, color: rgb(1, 1, 1) });

      const lines = wrapText(rtl(p.q.text), p.font, 26, contentW - 20);
      let y = SLIDE_H - 170;
      for (const line of lines) {
        page.drawText(line, {
          x: SLIDE_W - margin - p.font.widthOfTextAtSize(line, 26),
          y,
          size: 26,
          font: p.font,
          color: p.dark,
        });
        y -= 38;
      }
      page.drawRectangle({ x: margin, y: 40, width: contentW, height: 3, color: p.accent });
    } else if (p.frame === "corners") {
      page.drawRectangle({ x: 0, y: 0, width: SLIDE_W, height: SLIDE_H, color: p.dark });
      const bracket = 46;
      const bw = 5;
      const corners: [number, number, number, number][] = [
        [margin, SLIDE_H - margin, 1, -1],
        [SLIDE_W - margin, SLIDE_H - margin, -1, -1],
        [margin, margin, 1, 1],
        [SLIDE_W - margin, margin, -1, 1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        page.drawRectangle({ x: cx, y: cy - (dy > 0 ? bw : 0), width: dx * bracket, height: bw, color: p.accent });
        page.drawRectangle({ x: cx - (dx > 0 ? bw : 0), y: cy, width: bw, height: dy * bracket, color: p.accent });
      }
      if (label) {
        const lbl = rtl(label);
        page.drawText(lbl, {
          x: (SLIDE_W - p.font.widthOfTextAtSize(lbl, 14)) / 2,
          y: SLIDE_H - margin + 10,
          size: 14,
          font: p.font,
          color: p.accent,
        });
      }
      const lines = wrapText(rtl(p.q.text), p.font, 28, contentW - 60);
      const blockH = lines.length * 40;
      let y = SLIDE_H / 2 + blockH / 2 - 20;
      for (const line of lines) {
        page.drawText(line, {
          x: (SLIDE_W - p.font.widthOfTextAtSize(line, 28)) / 2,
          y,
          size: 28,
          font: p.font,
          color: rgb(1, 1, 1),
        });
        y -= 40;
      }
      page.drawText(numberLabel, {
        x: (SLIDE_W - p.font.widthOfTextAtSize(numberLabel, 12)) / 2,
        y: margin - 28,
        size: 12,
        font: p.font,
        color: rgb(0.6, 0.65, 0.72),
      });
    } else {
      // "card": dark backdrop, a lighter centered card with its own border/shadow-like inset
      page.drawRectangle({ x: 0, y: 0, width: SLIDE_W, height: SLIDE_H, color: p.dark });
      const cardMargin = 70;
      const cardX = cardMargin;
      const cardY = cardMargin;
      const cardW = SLIDE_W - cardMargin * 2;
      const cardH = SLIDE_H - cardMargin * 2;
      page.drawRectangle({
        x: cardX,
        y: cardY,
        width: cardW,
        height: cardH,
        color: rgb(0.97, 0.97, 0.99),
        borderColor: p.accent,
        borderWidth: 2,
      });
      page.drawRectangle({ x: cardX, y: cardY + cardH - 6, width: cardW, height: 6, color: p.accent });

      if (label) {
        const lbl = rtl(label);
        page.drawText(lbl, {
          x: cardX + cardW - 24 - p.font.widthOfTextAtSize(lbl, 13),
          y: cardY + cardH - 34,
          size: 13,
          font: p.font,
          color: p.accent,
        });
      }
      const lines = wrapText(rtl(p.q.text), p.font, 24, cardW - 80);
      let y = cardY + cardH - 90;
      for (const line of lines) {
        page.drawText(line, {
          x: cardX + cardW - 40 - p.font.widthOfTextAtSize(line, 24),
          y,
          size: 24,
          font: p.font,
          color: p.dark,
        });
        y -= 34;
      }
      page.drawText(numberLabel, {
        x: cardX + 24,
        y: cardY + 24,
        size: 12,
        font: p.font,
        color: rgb(0.55, 0.57, 0.6),
      });
    }
  }
}
