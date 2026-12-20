export type ElementBase = {
  id: string;
  x: number; // center x, in page-point space (A4 = 595 x 842)
  y: number; // center y, DOM/top-left-origin convention (y grows downward)
  w: number;
  h: number;
  rotationDeg: number; // clockwise, screen convention
  zIndex: number;
};

export type ImageElement = ElementBase & { type: "image"; src: string /* data URL */ };
export type TextElement = ElementBase & {
  type: "text";
  text: string;
  fontSize: number;
  color: string;
};

export type EditorElement = ImageElement | TextElement;
export type EditorPage = { elements: EditorElement[] };

export const PAGE_W = 595.28; // A4 at 72dpi, points — matches exportPdf.ts
export const PAGE_H = 841.89;
