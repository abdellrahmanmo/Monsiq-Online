import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdf, renderPageToCanvas } from "../lib/pdf";
import {
  ACCENT_PRESETS,
  TEMPLATE_PRESETS,
  downloadProjectPdf,
  updateProjectSnap,
  uploadProjectPdf,
  type ProjectRow,
} from "../lib/projects";
import { supabase } from "../lib/supabase";
import { WorksheetHeader, WorksheetFooter, type TemplateId } from "../components/WorksheetHeader";
import { buildExportPdf, downloadPdfBytes } from "../lib/exportPdf";
import { ocrCanvas } from "../lib/ocr";
import { detectQuestionSplits } from "../lib/questionDetect";

export default function Project() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  // The order of this array IS the final page order in the exported PDF —
  // not re-sorted — so dragging a chip to reorder it actually changes output.
  const [selectedOrder, setSelectedOrder] = useState<number[]>([]);
  const dragIndex = useRef<number | null>(null);
  const [accent, setAccent] = useState<string>(ACCENT_PRESETS[0].value);
  const [template, setTemplate] = useState<TemplateId>("banner");
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState("");
  const [ocrText, setOcrText] = useState<Map<number, string>>(new Map());
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [questionSplits, setQuestionSplits] = useState<Map<number, number[]>>(new Map());

  async function onSearch() {
    if (!pdfDoc || !search.trim()) return;
    setOcrBusy(true);
    setOcrProgress(0);
    const next = new Map(ocrText);
    const toScan = Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).filter((p) => !next.has(p));
    for (let i = 0; i < toScan.length; i++) {
      const p = toScan[i];
      const canvas = canvasRefs.current.get(p);
      if (!canvas) continue;
      try {
        const text = await ocrCanvas(canvas);
        next.set(p, text);
      } catch (e) {
        console.error("ocr failed on page", p, e);
        next.set(p, "");
      }
      setOcrProgress(Math.round(((i + 1) / toScan.length) * 100));
    }
    setOcrText(new Map(next));
    setOcrBusy(false);
  }

  const matchingPages = new Set(
    search.trim()
      ? Array.from(ocrText.entries())
          .filter(([, text]) => text.toLowerCase().includes(search.trim().toLowerCase()))
          .map(([p]) => p)
      : []
  );
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());

  const loadProject = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
    if (error) {
      setStatus("مقدرناش نجيب المشروع: " + error.message);
      return;
    }
    const row = data as ProjectRow;
    setProject(row);
    setSelectedOrder(row.snap?.selectedPages ?? []);
    setAccent(row.snap?.accent ?? ACCENT_PRESETS[0].value);
    setTemplate(row.snap?.template ?? "banner");

    if (row.pdf_path) {
      setStatus("بيحمّل الـPDF المحفوظ…");
      const { data: blob, error: dlErr } = await downloadProjectPdf(row.pdf_path);
      if (dlErr || !blob) {
        setStatus("مقدرناش نجيب الملف المحفوظ: " + (dlErr ?? ""));
        return;
      }
      const bytes = await blob.arrayBuffer();
      setPdfBytes(bytes.slice(0));
      const doc = await loadPdf(bytes);
      setPdfDoc(doc);
      setStatus("");
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (!pdfDoc) return;
    (async () => {
      const splits = new Map<number, number[]>();
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const canvas = canvasRefs.current.get(p);
        if (!canvas) continue;
        try {
          const rendered = await renderPageToCanvas(pdfDoc, p, 320);
          canvas.width = rendered.width;
          canvas.height = rendered.height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(rendered, 0, 0);
          splits.set(p, detectQuestionSplits(canvas));
        } catch (e) {
          console.error("page render failed", p, e);
        }
      }
      setQuestionSplits(splits);
    })();
  }, [pdfDoc]);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !project) return;
    setBusy(true);
    setStatus("بيترفع الملف…");

    const { path, error } = await uploadProjectPdf(project.id, file);
    if (error || !path) {
      setStatus("الرفع فشل: " + (error ?? ""));
      setBusy(false);
      return;
    }

    const bytes = await file.arrayBuffer();
    setPdfBytes(bytes.slice(0));
    const doc = await loadPdf(bytes.slice(0));
    setPdfDoc(doc);

    const { error: saveErr } = await updateProjectSnap(
      project.id,
      { selectedPages: [], numPages: doc.numPages },
      path
    );
    if (saveErr) setStatus("اترفع بس مانفعش يتحفظ في المشروع: " + saveErr);
    else setStatus("اترفع وبقى جزء من المشروع.");
    setBusy(false);
  }

  function toggle(page: number) {
    setSelectedOrder((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]
    );
  }

  function reorder(from: number, to: number) {
    setSelectedOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  async function onSave() {
    if (!project) return;
    setBusy(true);
    setStatus("بيتحفظ…");
    const { error } = await updateProjectSnap(project.id, {
      selectedPages: selectedOrder,
      numPages: pdfDoc?.numPages ?? 0,
      accent,
      template,
    });
    setBusy(false);
    setStatus(error ? "الحفظ فشل: " + error : "اتحفظ في حسابك على Supabase.");
  }

  async function onExport() {
    if (!pdfBytes) return;
    setExporting(true);
    setStatus("بيجهّز ملف الـPDF النهائي…");
    try {
      const bytes = await buildExportPdf({
        sourceBytes: pdfBytes,
        selectedPages: selectedOrder,
        title: project?.name ?? "مذكرة",
        accentHex: accent,
        template,
      });
      downloadPdfBytes(bytes, project?.name ?? "مذكرة");
      setStatus("اتصدّر ونزل على جهازك.");
    } catch (e) {
      setStatus("التصدير وقف: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExporting(false);
    }
  }

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500" dir="rtl">
        {status || "بيحمّل…"}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-sky-600 hover:underline">
            ← المشاريع
          </Link>
          <h1 className="font-semibold text-slate-800">{project.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/project/${project.id}/editor`}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            محرر التصميم الحر
          </Link>
          {pdfBytes && selectedOrder.length > 0 && (
            <button
              onClick={onExport}
              disabled={exporting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {exporting ? "بيتصدّر…" : "تصدير PDF"}
            </button>
          )}
          <button
            onClick={onSave}
            disabled={busy}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            احفظ
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {status && <p className="mb-4 text-sm text-slate-600">{status}</p>}

        {!pdfDoc && (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-12 text-slate-500 hover:border-sky-400">
            <span className="mb-2 font-medium">ارفع ملف PDF</span>
            <span className="text-sm text-slate-400">هيترفع لحسابك على Supabase ويتربط بالمشروع ده</span>
            <input type="file" accept="application/pdf" className="hidden" onChange={onUpload} />
          </label>
        )}

        {pdfDoc && (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-500">لون المذكرة:</span>
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.value}
                  title={p.name}
                  onClick={() => setAccent(p.value)}
                  className={`h-7 w-7 rounded-full ring-2 transition ${
                    accent === p.value ? "ring-slate-700" : "ring-transparent"
                  }`}
                  style={{ background: p.value }}
                />
              ))}
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-500">شكل الغلاف:</span>
              {TEMPLATE_PRESETS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTemplate(t.id)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    template === t.id
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-slate-300 text-slate-500"
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>

            {selectedOrder.length > 0 && (
              <div className="mb-6 overflow-hidden rounded-xl shadow-sm ring-1 ring-slate-200">
                <WorksheetHeader title={project.name} subject="مراجعة نهائية" accent={accent} template={template} />
                <div className="bg-white p-4 text-sm text-slate-600">
                  معاينة شكل ورقة المذكرة النهائية — {selectedOrder.length} صفحة مُختارة
                </div>
                <WorksheetFooter page={1} total={Math.max(1, Math.ceil(selectedOrder.length / 4))} />
              </div>
            )}
            <div className="mb-4 flex items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="دوّر داخل كلام الصفحات (OCR عند الطلب بس)…"
                className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                onClick={onSearch}
                disabled={ocrBusy || !search.trim()}
                className="shrink-0 rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {ocrBusy ? `بيقرا… ${ocrProgress}%` : "دوّر"}
              </button>
              {search.trim() && !ocrBusy && (
                <span className="text-xs text-slate-500">{matchingPages.size} صفحة فيها الكلمة</span>
              )}
            </div>

            <p className="mb-2 text-sm text-slate-500">
              اختار الصفحات اللي عايزها في المذكرة ({selectedOrder.length} من {pdfDoc.numPages})
            </p>

            {selectedOrder.length > 1 && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <span className="text-xs text-slate-400">اسحب لإعادة الترتيب:</span>
                {selectedOrder.map((p, i) => (
                  <div
                    key={p}
                    draggable
                    onDragStart={() => (dragIndex.current = i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex.current !== null && dragIndex.current !== i) reorder(dragIndex.current, i);
                      dragIndex.current = null;
                    }}
                    className="cursor-move select-none rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700"
                  >
                    {i + 1}. صفحة {p}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => toggle(p)}
                  className={`relative rounded-lg border-2 bg-white p-2 transition ${
                    selectedOrder.includes(p) ? "border-sky-500 ring-2 ring-sky-200" : "border-slate-200"
                  } ${matchingPages.has(p) ? "outline outline-2 outline-amber-400" : ""}`}
                >
                  {matchingPages.has(p) && (
                    <span className="absolute -top-2 -right-2 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      ✓
                    </span>
                  )}
                  <div className="relative">
                    <canvas
                      ref={(el) => {
                        if (el) canvasRefs.current.set(p, el);
                      }}
                      className="w-full rounded"
                    />
                    {(questionSplits.get(p) ?? []).map((y, idx) => {
                      const canvas = canvasRefs.current.get(p);
                      const pct = canvas ? (y / canvas.height) * 100 : 0;
                      return (
                        <div
                          key={idx}
                          className="pointer-events-none absolute right-0 left-0 border-t-2 border-dashed border-emerald-500"
                          style={{ top: `${pct}%` }}
                        />
                      );
                    })}
                  </div>
                  <span className="mt-1 block text-xs text-slate-500">
                    صفحة {p}
                    {(questionSplits.get(p)?.length ?? 0) > 0 && (
                      <> · {(questionSplits.get(p)?.length ?? 0) + 1} سؤال مُقترَح</>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
