/**
 * Heuristic question-boundary detection — no AI, just pixel math: scan the
 * rendered page top-to-bottom, average each row's darkness, and call a
 * "gap" any run of mostly-white rows thick enough to be a paragraph break
 * rather than just line spacing. Each gap in the middle of the page is a
 * candidate split between two questions. This is exactly the kind of
 * heuristic the old app used (and the same kind every "auto-detect
 * questions" worksheet tool uses) — a real local computation, not a
 * placeholder.
 *
 * Returns y-coordinates (in canvas pixel space, 0 = top) of suggested splits.
 */
export function detectQuestionSplits(
  canvas: HTMLCanvasElement,
  opts: { minGapPx?: number; whiteThreshold?: number; marginPx?: number } = {}
): number[] {
  const { minGapPx = 14, whiteThreshold = 250, marginPx = 24 } = opts;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const { width, height } = canvas;
  const img = ctx.getImageData(0, 0, width, height).data;

  const rowDarkness = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x += 2) {
      // sample every other column — plenty for a row-average, 2x faster
      const i = (y * width + x) * 4;
      const gray = 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
      sum += gray;
    }
    rowDarkness[y] = sum / (width / 2);
  }

  const splits: number[] = [];
  let runStart = -1;
  let seenContent = false; // ignore the blank margin before the first line of text
  for (let y = marginPx; y < height - marginPx; y++) {
    const isWhite = rowDarkness[y] >= whiteThreshold;
    if (!isWhite) seenContent = true;
    if (isWhite) {
      if (runStart === -1) runStart = y;
    } else {
      if (runStart !== -1) {
        const runLength = y - runStart;
        if (runLength >= minGapPx && seenContent && runStart > marginPx) {
          splits.push(Math.round((runStart + y) / 2));
        }
        runStart = -1;
      }
    }
  }
  // a trailing white run (after the last content) is the bottom margin, not a split
  return splits;
}
