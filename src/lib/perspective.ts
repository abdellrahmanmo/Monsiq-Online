export type Point = { x: number; y: number };

/**
 * Solves the affine transform (a,b,c,d,e,f) that maps src[0..2] onto
 * dst[0..2], i.e. the 2x3 matrix used by CanvasRenderingContext2D.transform.
 * Three point-pairs fully determine an affine map (6 unknowns, 6 equations).
 */
function affineFromTriangles(src: [Point, Point, Point], dst: [Point, Point, Point]) {
  const [p0, p1, p2] = src;
  const [q0, q1, q2] = dst;

  // x' = a*x + c*y + e
  // y' = b*x + d*y + f
  const denom = p0.x * (p1.y - p2.y) - p1.x * (p0.y - p2.y) + p2.x * (p0.y - p1.y);
  if (Math.abs(denom) < 1e-10) return null; // degenerate triangle

  function solveFor(qa: number, qb: number, qc: number) {
    const a = (qa * (p1.y - p2.y) - qb * (p0.y - p2.y) + qc * (p0.y - p1.y)) / denom;
    const b = (p0.x * (qb - qc) - p1.x * (qa - qc) + p2.x * (qa - qb)) / denom;
    const c =
      (p0.x * (p1.y * qc - p2.y * qb) -
        p1.x * (p0.y * qc - p2.y * qa) +
        p2.x * (p0.y * qb - p1.y * qa)) /
      denom;
    return [a, b, c];
  }

  const [a, c, e] = solveFor(q0.x, q1.x, q2.x);
  const [b, d, f] = solveFor(q0.y, q1.y, q2.y);
  return { a, b, c, d, e, f };
}

/**
 * Warps the quad `srcQuad` (TL, TR, BR, BL, in that order) of `source` onto
 * `dstQuad` on a new `outWidth` x `outHeight` canvas, by splitting both
 * quads into 2 triangles sharing the TR–BL diagonal and warping each
 * triangle with its own affine transform.
 *
 * True projective (homography) warping needs WebGL; Canvas2D only gives
 * affine transforms. Splitting into 2 triangles is the standard
 * workaround — exact at the 4 corners and a close approximation elsewhere.
 * For a photographed page (mild-to-moderate perspective, not an extreme
 * fisheye angle) the seam along the diagonal is imperceptible. Documented
 * here rather than silently passed off as a full homography.
 */
export function warpQuadToQuad(
  source: HTMLCanvasElement | HTMLImageElement,
  srcQuad: [Point, Point, Point, Point],
  dstQuad: [Point, Point, Point, Point],
  outWidth: number,
  outHeight: number
): HTMLCanvasElement {
  const [sTl, sTr, sBr, sBl] = srcQuad;
  const [dTl, dTr, dBr, dBl] = dstQuad;

  const out = document.createElement("canvas");
  out.width = outWidth;
  out.height = outHeight;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("مقدرش يجهّز canvas للتصحيح");

  function drawTriangle(sTri: [Point, Point, Point], dTri: [Point, Point, Point]) {
    const m = affineFromTriangles(sTri, dTri);
    if (!m) return;
    ctx!.save();
    ctx!.beginPath();
    ctx!.moveTo(dTri[0].x, dTri[0].y);
    ctx!.lineTo(dTri[1].x, dTri[1].y);
    ctx!.lineTo(dTri[2].x, dTri[2].y);
    ctx!.closePath();
    ctx!.clip();
    ctx!.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx!.drawImage(source, 0, 0);
    ctx!.restore();
  }

  // Triangle 1: TL, TR, BL — Triangle 2: TR, BR, BL (shared diagonal TR-BL)
  drawTriangle([sTl, sTr, sBl], [dTl, dTr, dBl]);
  drawTriangle([sTr, sBr, sBl], [dTr, dBr, dBl]);

  return out;
}

/** Straightens the document quad `src` in `source` into an upright rectangle. */
export function warpQuadToRect(
  source: HTMLCanvasElement | HTMLImageElement,
  src: [Point, Point, Point, Point],
  outWidth: number,
  outHeight: number
): HTMLCanvasElement {
  const rect: [Point, Point, Point, Point] = [
    { x: 0, y: 0 },
    { x: outWidth, y: 0 },
    { x: outWidth, y: outHeight },
    { x: 0, y: outHeight },
  ];
  return warpQuadToQuad(source, src, rect, outWidth, outHeight);
}

/**
 * A simple, local edge-guess for the initial corner handles: assumes the
 * document is roughly centered and axis-aligned with a small margin, so the
 * teacher starts from a sensible default instead of the image's bare
 * corners. Real contour detection (finding the actual paper edges under
 * perspective) needs proper computer vision (OpenCV.js) — out of scope
 * here, so this is honestly a guess the teacher is expected to drag into
 * place, not an auto-detector.
 */
export function guessInitialQuad(width: number, height: number): [Point, Point, Point, Point] {
  const mx = width * 0.06;
  const my = height * 0.06;
  return [
    { x: mx, y: my },
    { x: width - mx, y: my },
    { x: width - mx, y: height - my },
    { x: mx, y: height - my },
  ];
}
