import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listQuestions, type QuestionRow } from "../lib/questions";
import { buildSlidesPdf, type SlideFrame } from "../lib/slidesExport";
import { downloadPdfBytes } from "../lib/exportPdf";
import { ACCENT_PRESETS } from "../lib/projects";

const FRAME_PRESETS: { id: SlideFrame; name: string; blurb: string }[] = [
  { id: "card", name: "كارت فاتح", blurb: "خلفية غامقة وكارت أبيض في النص" },
  { id: "band", name: "شريط علوي", blurb: "شريط لون فوق وخلفية فاتحة للسؤال" },
  { id: "corners", name: "زوايا مزخرفة", blurb: "خلفية غامقة مع إطار زوايا" },
];

export default function Slides() {
  const [rows, setRows] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [frame, setFrame] = useState<SlideFrame>("card");
  const [accent, setAccent] = useState(ACCENT_PRESETS[0].value);
  const [deckTitle, setDeckTitle] = useState("مراجعة سريعة");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh(q = search) {
    setLoading(true);
    const { data, error } = await listQuestions(q);
    if (error) setError(error);
    setRows(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function onExport() {
    const chosen = rows.filter((r) => selected.has(r.id));
    if (chosen.length === 0) return;
    setExporting(true);
    setError(null);
    try {
      const bytes = await buildSlidesPdf(chosen, { accentHex: accent, frame, deckTitle });
      downloadPdfBytes(bytes, deckTitle || "اسلايدات");
    } catch (e) {
      setError("فشل التصدير: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="app-shell" dir="rtl">
      <header className="glass-header">
        <div className="flex items-center gap-3">
          <Link to="/" className="link-accent">
            ← المشاريع
          </Link>
          <h1 className="font-semibold text-[var(--ink)]">مولّد الاسلايدات (سؤال في كل اسلايد)</h1>
        </div>
        <button onClick={onExport} disabled={exporting || selected.size === 0} className="btn-success px-4 py-2 text-sm">
          {exporting ? "بيتصدّر…" : `تصدير ${selected.size > 0 ? `(${selected.size})` : ""}`}
        </button>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="glass-panel mb-6 p-5">
          <label className="mb-1 block text-sm text-[var(--ink-soft)]">عنوان مجموعة الاسلايدات</label>
          <input
            value={deckTitle}
            onChange={(e) => setDeckTitle(e.target.value)}
            className="glass-input mb-4 w-full px-3 py-2 text-sm"
          />

          <p className="mb-2 text-sm text-[var(--ink-soft)]">شكل الإطار</p>
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {FRAME_PRESETS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFrame(f.id)}
                className={`rounded-xl border p-3 text-right transition ${
                  frame === f.id
                    ? "border-[var(--accent-a)] bg-[rgba(94,161,255,0.12)]"
                    : "border-[var(--glass-border)] hover:border-[var(--glass-border-strong)]"
                }`}
              >
                <p className="text-sm font-semibold text-[var(--ink)]">{f.name}</p>
                <p className="mt-0.5 text-xs text-[var(--ink-faint)]">{f.blurb}</p>
              </button>
            ))}
          </div>

          <p className="mb-2 text-sm text-[var(--ink-soft)]">لون الإطار</p>
          <div className="flex items-center gap-2">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.value}
                title={p.name}
                onClick={() => setAccent(p.value)}
                className={`h-7 w-7 rounded-full ring-2 transition ${
                  accent === p.value ? "ring-[var(--accent-a)]" : "ring-transparent"
                }`}
                style={{ background: p.value }}
              />
            ))}
          </div>
        </div>

        <input
          placeholder="دوّر في بنك الأسئلة علشان تختار منه…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            refresh(e.target.value);
          }}
          className="glass-input mb-4 w-full px-3 py-2 text-sm"
        />

        {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

        {loading ? (
          <p className="text-[var(--ink-faint)]">بيحمّل…</p>
        ) : rows.length === 0 ? (
          <p className="glass-panel-soft border-dashed p-8 text-center text-[var(--ink-faint)]">
            بنك الأسئلة فاضي. ضيف أسئلة الأول من صفحة بنك الأسئلة.
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((q) => (
              <li key={q.id}>
                <label className="glass-panel flex cursor-pointer items-start gap-3 p-3">
                  <input type="checkbox" checked={selected.has(q.id)} onChange={() => toggle(q.id)} className="mt-1" />
                  <div>
                    <p className="text-sm text-[var(--ink)]">{q.text}</p>
                    <p className="mt-1 text-xs text-[var(--ink-faint)]">{q.subject || "—"} · {q.lesson || "—"}</p>
                  </div>
                </label>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
