import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cleanupImage } from "../lib/imageCleanup";
import { guessInitialQuad, warpQuadToRect, type Point } from "../lib/perspective";

const HANDLE_LABELS = ["أعلى يسار", "أعلى يمين", "أسفل يمين", "أسفل يسار"];

export default function ImageCleanup() {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [displaySize, setDisplaySize] = useState({ w: 0, h: 0 });
  // corner handles, stored in DISPLAYED image pixel space (not natural size)
  const [corners, setCorners] = useState<Point[] | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [straightened, setStraightened] = useState<HTMLCanvasElement | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [binarize, setBinarize] = useState(false);
  const [strength, setStrength] = useState(1.3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setStraightened(null);
    setAfter(null);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = url;
  }

  // once the image is loaded and laid out, measure its displayed size and
  // seed the 4 corner handles with a reasonable default guess
  useEffect(() => {
    if (!imgEl || !imgRef.current) return;
    const el = imgRef.current;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w && h) {
        setDisplaySize({ w, h });
        setCorners(guessInitialQuad(w, h));
      }
    };
    if (el.complete) measure();
    el.onload = measure;
  }, [imgEl]);

  function onHandleDrag(e: React.PointerEvent, idx: number) {
    e.preventDefault();
    setDragIdx(idx);
  }

  useEffect(() => {
    if (dragIdx === null) return;
    function onMove(e: PointerEvent) {
      if (!wrapRef.current || !corners) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(displaySize.w, e.clientX - rect.left));
      const y = Math.max(0, Math.min(displaySize.h, e.clientY - rect.top));
      setCorners((prev) => {
        if (!prev) return prev;
        const next = [...prev];
        next[dragIdx!] = { x, y };
        return next;
      });
    }
    function onUp() {
      setDragIdx(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragIdx, corners, displaySize]);

  function onStraighten() {
    if (!imgEl || !corners || !displaySize.w) return;
    setError(null);
    try {
      // scale handle positions (in displayed px) up to the image's natural
      // resolution before warping, so the output isn't limited to screen size
      const sx = imgEl.naturalWidth / displaySize.w;
      const sy = imgEl.naturalHeight / displaySize.h;
      const scaled = corners.map((p) => ({ x: p.x * sx, y: p.y * sy })) as [Point, Point, Point, Point];

      // output aspect ratio follows the average of the quad's two widths/heights
      const widthTop = Math.hypot(scaled[1].x - scaled[0].x, scaled[1].y - scaled[0].y);
      const widthBottom = Math.hypot(scaled[2].x - scaled[3].x, scaled[2].y - scaled[3].y);
      const heightLeft = Math.hypot(scaled[3].x - scaled[0].x, scaled[3].y - scaled[0].y);
      const heightRight = Math.hypot(scaled[2].x - scaled[1].x, scaled[2].y - scaled[1].y);
      const outW = Math.round((widthTop + widthBottom) / 2);
      const outH = Math.round((heightLeft + heightRight) / 2);

      const canvas = warpQuadToRect(imgEl, scaled, Math.max(50, outW), Math.max(50, outH));
      setStraightened(canvas);
      setAfter(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onClean() {
    if (!straightened) return;
    setBusy(true);
    setError(null);
    try {
      const blob: Blob = await new Promise((resolve, reject) =>
        straightened.toBlob((b) => (b ? resolve(b) : reject(new Error("فشل تجهيز الصورة"))), "image/png")
      );
      const straightenedFile = new File([blob], "straightened.png", { type: "image/png" });
      const cleaned = await cleanupImage(straightenedFile, { binarize, strength });
      setAfter(URL.createObjectURL(cleaned));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <Link to="/" className="text-sky-600 hover:underline">
          ← المشاريع
        </Link>
        <h1 className="font-semibold text-slate-800">تنظيف الصور (زي ماسح المستندات)</h1>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <p className="mb-4 text-sm text-slate-500">
          خطوتين: اسحب الزوايا الأربعة لتحيط بحدود الورقة في الصورة (زي أي تطبيق مسح مستندات)،
          وبعدين نظّف التباين. كل المعالجة محليًا جوه المتصفح.
        </p>

        {!file && (
          <label className="mb-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-8 text-slate-500 hover:border-sky-400">
            <span>ارفع صورة (كتاب اتصوّر بالموبايل مثلًا)</span>
            <input type="file" accept="image/*" className="hidden" onChange={onPick} />
          </label>
        )}

        {imgEl && !straightened && (
          <div className="mb-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p className="mb-2 text-sm font-medium text-slate-700">
              1) اسحب الزوايا لتحدّد حواف الورقة
            </p>
            <div
              ref={wrapRef}
              className="relative mx-auto select-none"
              style={{ width: displaySize.w || undefined, touchAction: "none" }}
            >
              <img
                ref={imgRef}
                src={imgEl.src}
                className="block max-h-[70vh] w-full rounded"
                draggable={false}
              />
              {corners && displaySize.w > 0 && (
                <svg
                  className="pointer-events-none absolute inset-0"
                  width={displaySize.w}
                  height={displaySize.h}
                >
                  <polygon
                    points={corners.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="rgba(14,165,233,0.15)"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                  />
                </svg>
              )}
              {corners?.map((p, i) => (
                <div
                  key={i}
                  onPointerDown={(e) => onHandleDrag(e, i)}
                  title={HANDLE_LABELS[i]}
                  className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-move rounded-full border-2 border-white bg-sky-500 shadow"
                  style={{ left: p.x, top: p.y, touchAction: "none" }}
                />
              ))}
            </div>
            <button
              onClick={onStraighten}
              className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              تصحيح المنظور
            </button>
          </div>
        )}

        {straightened && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <button
                onClick={() => {
                  setStraightened(null);
                  setAfter(null);
                }}
                className="text-sm text-slate-500 hover:underline"
              >
                ← رجوع للزوايا
              </button>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={binarize} onChange={(e) => setBinarize(e.target.checked)} />
                حوّل لأبيض وأسود صريح
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                قوة التباين
                <input
                  type="range"
                  min="0.8"
                  max="2"
                  step="0.1"
                  value={strength}
                  onChange={(e) => setStrength(Number(e.target.value))}
                />
              </label>
              <button
                onClick={onClean}
                disabled={busy}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {busy ? "بينظّف…" : "2) نظّف الصورة"}
              </button>
              {error && <span className="text-sm text-red-600">{error}</span>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-slate-500">بعد تصحيح المنظور</p>
                <StraightenedPreview canvas={straightened} />
              </div>
              <div>
                <p className="mb-1 text-xs text-slate-500">بعد تنظيف التباين</p>
                {after ? (
                  <>
                    <img src={after} className="w-full rounded-lg ring-1 ring-slate-200" />
                    <a
                      href={after}
                      download="صورة-منظفة.png"
                      className="mt-2 inline-block text-sm font-medium text-sky-600 hover:underline"
                    >
                      نزّل الصورة
                    </a>
                  </>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-300 p-8 text-sm text-slate-400">
                    دوس "نظّف الصورة"
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function StraightenedPreview({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = "";
    canvas.className = "w-full rounded-lg ring-1 ring-slate-200";
    ref.current.appendChild(canvas);
  }, [canvas]);
  return <div ref={ref} />;
}
