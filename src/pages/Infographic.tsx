import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { toPng } from "html-to-image";
import {
  annotateImage,
  generateInfographic,
  type AiAnnotateImageResult,
  type AiInfographicResult,
} from "../lib/ai";
import { buildInfographicPdf } from "../lib/infographicExport";
import { downloadPdfBytes } from "../lib/exportPdf";

const ACCENT_CLASSES: Record<string, string> = {
  blue: "bg-blue-600",
  sky: "bg-sky-600",
  green: "bg-green-600",
  emerald: "bg-emerald-600",
  amber: "bg-amber-600",
  orange: "bg-orange-600",
  red: "bg-red-600",
  purple: "bg-purple-600",
  pink: "bg-pink-600",
};

const MARKER_COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#db2777", "#0891b2"];

type Tab = "text" | "upload";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Infographic() {
  const [tab, setTab] = useState<Tab>("text");

  // text → structured infographic
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiInfographicResult | null>(null);

  // uploaded image → annotated infographic
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [annotated, setAnnotated] = useState<AiAnnotateImageResult | null>(null);
  const [annotating, setAnnotating] = useState(false);

  const [exportingPng, setExportingPng] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const annotatedRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function onGenerate() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    const { data, error } = await generateInfographic(text);
    setLoading(false);
    if (error || !data) {
      setError(error ?? "مقدرناش نولّد الانفوجرافيك.");
      return;
    }
    setResult(data);
  }

  async function onFileChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setAnnotated(null);
    setResult(null);

    if (file.type.startsWith("image/")) {
      const dataUrl = await readFileAsDataUrl(file);
      setImagePreview(dataUrl);
      setAnnotating(true);
      const { data, error } = await annotateImage(dataUrl);
      setAnnotating(false);
      if (error || !data) {
        setError(error ?? "مقدرناش نحلل الصورة.");
        return;
      }
      setAnnotated(data);
    } else if (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      const content = await file.text();
      setTab("text");
      setText(content);
    } else {
      setError("النوع ده مش مدعوم لسه — ارفع صورة، أو ملف نصي .txt.");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function onExportPdf() {
    if (!result) return;
    setExportingPdf(true);
    try {
      const bytes = await buildInfographicPdf(result);
      downloadPdfBytes(bytes, result.title || "انفوجرافيك");
    } catch (e) {
      setError("فشل التصدير: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExportingPdf(false);
    }
  }

  async function onExportPng(ref: React.RefObject<HTMLDivElement | null>, filename: string) {
    if (!ref.current) return;
    setExportingPng(true);
    try {
      const dataUrl = await toPng(ref.current, { pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${filename}.png`;
      a.click();
    } catch (e) {
      setError("فشل تصدير الصورة: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExportingPng(false);
    }
  }

  const accentClass = ACCENT_CLASSES[result?.accent?.toLowerCase() ?? ""] ?? "bg-blue-600";

  return (
    <div className="app-shell" dir="rtl">
      <header className="glass-header">
        <div className="flex items-center gap-3">
          <Link to="/" className="link-accent">
            ← المشاريع
          </Link>
          <h1 className="font-semibold text-[var(--ink)]">مولّد الانفوجرافيك التعليمي (AI)</h1>
        </div>
        <div className="flex items-center gap-2">
          {result && (
            <>
              <button onClick={() => onExportPng(cardRef, result.title || "انفوجرافيك")} disabled={exportingPng} className="btn-glass px-3 py-2 text-sm">
                {exportingPng ? "بيتصدّر…" : "تحميل صورة PNG"}
              </button>
              <button onClick={onExportPdf} disabled={exportingPdf} className="btn-success px-3 py-2 text-sm">
                {exportingPdf ? "بيتصدّر…" : "تحميل PDF"}
              </button>
            </>
          )}
          {annotated && (
            <button
              onClick={() => onExportPng(annotatedRef, annotated.title || "انفوجرافيك")}
              disabled={exportingPng}
              className="btn-success px-3 py-2 text-sm"
            >
              {exportingPng ? "بيتصدّر…" : "تحميل صورة PNG"}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="mb-6 flex gap-2">
          <button
            onClick={() => setTab("text")}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === "text" ? "btn-glow" : "btn-glass"
            }`}
          >
            من نص
          </button>
          <button
            onClick={() => setTab("upload")}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === "upload" ? "btn-glow" : "btn-glass"
            }`}
          >
            من صورة أو ملف
          </button>
        </div>

        {tab === "text" ? (
          <div className="mb-6 glass-panel p-5">
            <p className="mb-2 text-sm text-[var(--ink-soft)]">
              الصق نص الدرس أو الموضوع اللي عايز تحوّله لانفوجرافيك تعليمي، وهنولّدلك عنوان وأقسام ونقاط جاهزة للتصدير.
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="مثال: الدرس عن الدورة الدموية... أو الصق أي نص من ملفك"
              rows={6}
              className="glass-input mb-3 w-full p-3 text-sm"
            />
            <button onClick={onGenerate} disabled={loading || !text.trim()} className="btn-glow px-4 py-2 text-sm">
              {loading ? "بيفكر…" : "✨ ولّد الانفوجرافيك"}
            </button>
          </div>
        ) : (
          <div className="mb-6 glass-panel p-5">
            <p className="mb-3 text-sm text-[var(--ink-soft)]">
              ارفع صورة (لقطة شاشة، صفحة كتاب، رسم توضيحي…) وهنحللها ونحط عليها ملاحظات مرقّمة بتشرح كل جزء فيها. أو ارفع ملف
              نصي .txt وهنحوّله لانفوجرافيك زي التبويب التاني.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.txt,.md"
              onChange={onFileChosen}
              className="glass-input w-full p-2 text-sm"
            />
            {annotating && <p className="mt-3 text-sm text-[var(--ink-faint)]">بيحلل الصورة…</p>}
          </div>
        )}

        {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

        {result && (
          <div ref={cardRef} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className={`${accentClass} px-6 py-8 text-white`}>
              <h2 className="text-2xl font-bold">{result.title}</h2>
              {result.subtitle && <p className="mt-1 text-sm opacity-90">{result.subtitle}</p>}
            </div>
            <div className="space-y-4 p-6">
              {result.sections.map((s, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-4">
                  <h3 className="mb-2 flex items-center gap-2 font-semibold text-slate-800">
                    <span>{s.icon}</span>
                    {s.heading}
                  </h3>
                  <ul className="list-inside list-disc space-y-1 text-sm text-slate-600">
                    {s.points.map((p, j) => (
                      <li key={j}>{p}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {result.summary && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">{result.summary}</p>}
            </div>
          </div>
        )}

        {annotated && imagePreview && (
          <div ref={annotatedRef} className="overflow-hidden rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="mb-4 text-xl font-bold text-slate-800">{annotated.title}</h2>
            <div className="relative mb-5 inline-block w-full">
              <img src={imagePreview} className="w-full rounded-lg" />
              {annotated.callouts.map((c, i) => {
                const [ymin, xmin, ymax, xmax] = c.box;
                const cx = ((xmin + xmax) / 2 / 1000) * 100;
                const cy = ((ymin + ymax) / 2 / 1000) * 100;
                const color = MARKER_COLORS[i % MARKER_COLORS.length];
                return (
                  <span
                    key={i}
                    title={c.label}
                    className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-white shadow-md ring-2 ring-white"
                    style={{ left: `${cx}%`, top: `${cy}%`, background: color }}
                  >
                    {i + 1}
                  </span>
                );
              })}
            </div>
            <ul className="space-y-2">
              {annotated.callouts.map((c, i) => (
                <li key={i} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ background: MARKER_COLORS[i % MARKER_COLORS.length] }}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{c.label}</p>
                    <p className="text-sm text-slate-600">{c.explanation}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
