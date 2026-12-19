import { useState } from "react";
import { Link } from "react-router-dom";
import { cleanupImage } from "../lib/imageCleanup";

export default function ImageCleanup() {
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [binarize, setBinarize] = useState(false);
  const [strength, setStrength] = useState(1.3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setBefore(URL.createObjectURL(f));
    setAfter(null);
  }

  async function onClean() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await cleanupImage(file, { binarize, strength });
      setAfter(URL.createObjectURL(blob));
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
        <h1 className="font-semibold text-slate-800">تنظيف الصور</h1>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <p className="mb-4 text-sm text-slate-500">
          معالجة محلية بالكامل جوه المتصفح (تباين تلقائي + تحويل أبيض وأسود اختياري) — من غير رفع
          الصورة لأي سيرفر.
        </p>

        <label className="mb-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-8 text-slate-500 hover:border-sky-400">
          <span>ارفع صورة (كتاب اتصوّر بالموبايل مثلًا)</span>
          <input type="file" accept="image/*" className="hidden" onChange={onPick} />
        </label>

        {before && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={binarize} onChange={(e) => setBinarize(e.target.checked)} />
                حوّل لأبيض وأسود صريح (نص واضح جدًا)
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
                {busy ? "بينظّف…" : "نظّف الصورة"}
              </button>
              {error && <span className="text-sm text-red-600">{error}</span>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-slate-500">قبل</p>
                <img src={before} className="w-full rounded-lg ring-1 ring-slate-200" />
              </div>
              <div>
                <p className="mb-1 text-xs text-slate-500">بعد</p>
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
