import { useState } from "react";
import { Link } from "react-router-dom";
import { generateInfographic, type AiInfographicResult } from "../lib/ai";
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

export default function Infographic() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiInfographicResult | null>(null);
  const [exporting, setExporting] = useState(false);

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

  async function onExport() {
    if (!result) return;
    setExporting(true);
    try {
      const bytes = await buildInfographicPdf(result);
      downloadPdfBytes(bytes, result.title || "انفوجرافيك");
    } catch (e) {
      setError("فشل التصدير: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExporting(false);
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
        {result && (
          <button
            onClick={onExport}
            disabled={exporting}
            className="btn-success px-3 py-2 text-sm"
          >
            {exporting ? "بيتصدّر…" : "تحميل PDF"}
          </button>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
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
          <button
            onClick={onGenerate}
            disabled={loading || !text.trim()}
            className="btn-glow px-4 py-2 text-sm"
          >
            {loading ? "بيفكر…" : "✨ ولّد الانفوجرافيك"}
          </button>
          {error && <p className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
        </div>

        {result && (
          <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className={`${accentClass} px-6 py-8 text-white`}>
              <h2 className="text-2xl font-bold">{result.title}</h2>
              {result.subtitle && <p className="mt-1 text-sm opacity-90">{result.subtitle}</p>}
            </div>
            <div className="space-y-4 p-6">
              {result.sections.map((s, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-4">
                  <h3 className="mb-2 flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <span>{s.icon}</span>
                    {s.heading}
                  </h3>
                  <ul className="list-inside list-disc space-y-1 text-sm text-[var(--ink-soft)]">
                    {s.points.map((p, j) => (
                      <li key={j}>{p}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {result.summary && <p className="rounded-lg bg-slate-50 p-3 text-sm text-[var(--ink-faint)]">{result.summary}</p>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
