import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { addQuestion, deleteQuestion, listQuestions, type QuestionRow } from "../lib/questions";
import { explainQuestion, type AiExplainResult } from "../lib/ai";

const difficultyLabel: Record<QuestionRow["difficulty"], string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

export default function QuestionBank() {
  const { user } = useAuth();
  const [rows, setRows] = useState<QuestionRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState("");
  const [lesson, setLesson] = useState("");
  const [difficulty, setDifficulty] = useState<QuestionRow["difficulty"]>("medium");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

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

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    const { error } = await addQuestion({ subject, lesson, difficulty, text });
    setSaving(false);
    if (error) {
      setError(error);
      return;
    }
    setText("");
    refresh();
  }

  async function onDelete(id: string) {
    const { error } = await deleteQuestion(id);
    if (error) setError(error);
    else refresh();
  }

  const [explaining, setExplaining] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, AiExplainResult>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  async function onExplain(q: QuestionRow) {
    setExplaining(q.id);
    setAiErrors((prev) => ({ ...prev, [q.id]: "" }));
    const { data, error } = await explainQuestion(q.text);
    setExplaining(null);
    if (error || !data) {
      setAiErrors((prev) => ({ ...prev, [q.id]: error ?? "مقدرناش نحلل السؤال." }));
      return;
    }
    setExplanations((prev) => ({ ...prev, [q.id]: data }));
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-sky-600 hover:underline">
            ← المشاريع
          </Link>
          <h1 className="font-semibold text-slate-800">بنك الأسئلة المشترك</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <form onSubmit={onAdd} className="mb-8 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-3 font-semibold text-slate-700">ضيف سؤال للبنك</h2>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <input
              placeholder="المادة"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="الدرس"
              value={lesson}
              onChange={(e) => setLesson(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as QuestionRow["difficulty"])}
            className="mb-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="easy">سهل</option>
            <option value="medium">متوسط</option>
            <option value="hard">صعب</option>
          </select>
          <textarea
            required
            placeholder="نص السؤال"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            rows={3}
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {saving ? "بيتضاف…" : "+ إضافة"}
          </button>
        </form>

        <input
          placeholder="دوّر في بنك الأسئلة…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            refresh(e.target.value);
          }}
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-slate-500">بيحمّل…</p>
        ) : rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            البنك لسه فاضي. ضيف أول سؤال من الفورم فوق.
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((q) => (
              <li key={q.id} className="flex items-start justify-between gap-3 rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <div>
                  <p className="text-sm text-slate-800">{q.text}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {q.subject || "—"} · {q.lesson || "—"} · {difficultyLabel[q.difficulty]}
                  </p>
                  {explanations[q.id] && (
                    <div className="mt-2 rounded-lg bg-sky-50 p-2 text-xs text-sky-900 ring-1 ring-sky-100">
                      <p className="font-semibold">
                        {explanations[q.id].topic} · {explanations[q.id].skill} · {explanations[q.id].difficulty}
                      </p>
                      <p className="mt-1">{explanations[q.id].explanation}</p>
                    </div>
                  )}
                  {aiErrors[q.id] && <p className="mt-2 text-xs text-red-600">{aiErrors[q.id]}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <button
                    onClick={() => onExplain(q)}
                    disabled={explaining === q.id}
                    className="text-xs text-sky-600 hover:underline disabled:opacity-50"
                  >
                    {explaining === q.id ? "بيحلل…" : "✨ اشرح بالـ AI"}
                  </button>
                  {q.added_by === user?.id && (
                    <button onClick={() => onDelete(q.id)} className="text-xs text-red-600 hover:underline">
                      حذف
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
