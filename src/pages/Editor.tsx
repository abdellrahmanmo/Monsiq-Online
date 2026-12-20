import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { downloadProjectPdf, type ProjectRow } from "../lib/projects";
import { loadPdf, renderPageToCanvas } from "../lib/pdf";
import { buildEditorPdf } from "../lib/editorExport";
import { downloadPdfBytes } from "../lib/exportPdf";
import { PAGE_H, PAGE_W, type EditorElement, type EditorPage } from "../lib/editorTypes";

const DISPLAY_SCALE = 0.6; // editor canvas shown at 60% of real point size

let idCounter = 0;
const nextId = () => `el_${Date.now()}_${idCounter++}`;

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [thumbs, setThumbs] = useState<{ page: number; src: string }[]>([]);
  const [pages, setPages] = useState<EditorPage[]>([{ elements: [] }]);
  const [activePage, setActivePage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
    if (error) {
      setStatus("مقدرناش نجيب المشروع: " + error.message);
      return;
    }
    const row = data as ProjectRow;
    setProject(row);
    if (row.snap && (row.snap as unknown as { editorPages?: EditorPage[] }).editorPages) {
      setPages((row.snap as unknown as { editorPages: EditorPage[] }).editorPages);
    }

    if (!row.pdf_path) return;
    setStatus("بيحمّل صفحات الـPDF…");
    const { data: blob, error: dlErr } = await downloadProjectPdf(row.pdf_path);
    if (dlErr || !blob) {
      setStatus("مقدرناش نجيب الملف: " + (dlErr ?? ""));
      return;
    }
    const bytes = await blob.arrayBuffer();
    const doc = await loadPdf(bytes);
    const selectedPages: number[] = row.snap?.selectedPages?.length
      ? row.snap.selectedPages
      : Array.from({ length: doc.numPages }, (_, i) => i + 1);

    const list: { page: number; src: string }[] = [];
    for (const p of selectedPages) {
      const canvas = await renderPageToCanvas(doc, p, 300);
      list.push({ page: p, src: canvas.toDataURL("image/png") });
    }
    setThumbs(list);
    setStatus("");
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function updateElement(elId: string, patch: Partial<EditorElement>) {
    setPages((prev) => {
      const next = [...prev];
      next[activePage] = {
        elements: next[activePage].elements.map((e) => (e.id === elId ? ({ ...e, ...patch } as EditorElement) : e)),
      };
      return next;
    });
  }

  function addImage(src: string, naturalW: number, naturalH: number) {
    const maxW = 260;
    const scale = Math.min(1, maxW / naturalW);
    const w = naturalW * scale;
    const h = naturalH * scale;
    const maxZ = Math.max(0, ...pages[activePage].elements.map((e) => e.zIndex));
    const el: EditorElement = {
      id: nextId(),
      type: "image",
      src,
      x: PAGE_W / 2,
      y: PAGE_H / 2,
      w,
      h,
      rotationDeg: 0,
      zIndex: maxZ + 1,
    };
    setPages((prev) => {
      const next = [...prev];
      next[activePage] = { elements: [...next[activePage].elements, el] };
      return next;
    });
    setSelectedId(el.id);
  }

  function addText() {
    const maxZ = Math.max(0, ...pages[activePage].elements.map((e) => e.zIndex));
    const el: EditorElement = {
      id: nextId(),
      type: "text",
      text: "نص جديد",
      fontSize: 20,
      color: "#12324a",
      x: PAGE_W / 2,
      y: PAGE_H / 2,
      w: 200,
      h: 30,
      rotationDeg: 0,
      zIndex: maxZ + 1,
    };
    setPages((prev) => {
      const next = [...prev];
      next[activePage] = { elements: [...next[activePage].elements, el] };
      return next;
    });
    setSelectedId(el.id);
  }

  function removeSelected() {
    if (!selectedId) return;
    setPages((prev) => {
      const next = [...prev];
      next[activePage] = { elements: next[activePage].elements.filter((e) => e.id !== selectedId) };
      return next;
    });
    setSelectedId(null);
  }

  function addPage() {
    setPages((prev) => [...prev, { elements: [] }]);
    setActivePage(pages.length);
  }

  async function onSave() {
    if (!project) return;
    setStatus("بيتحفظ…");
    const { error } = await supabase
      .from("projects")
      .update({ snap: { ...project.snap, editorPages: pages } })
      .eq("id", project.id);
    setStatus(error ? "الحفظ فشل: " + error.message : "اتحفظ.");
  }

  async function onExport() {
    setExporting(true);
    setStatus("بيجهّز الـPDF…");
    try {
      const bytes = await buildEditorPdf(pages);
      downloadPdfBytes(bytes, (project?.name ?? "تصميم") + "-تصميم-حر");
      setStatus("اتصدّر ونزل.");
    } catch (e) {
      setStatus("فشل التصدير: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setExporting(false);
    }
  }

  const active = pages[activePage];
  const selected = active?.elements.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="flex h-screen flex-col bg-slate-50" dir="rtl">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-center gap-3">
          <Link to={`/project/${id}`} className="text-sky-600 hover:underline">
            ← المشروع
          </Link>
          <h1 className="font-semibold text-slate-800">محرر التصميم الحر</h1>
        </div>
        <div className="flex items-center gap-2">
          {status && <span className="text-xs text-slate-500">{status}</span>}
          <button onClick={onSave} className="rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
            احفظ التصميم
          </button>
          <button
            onClick={onExport}
            disabled={exporting}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {exporting ? "بيتصدّر…" : "تصدير PDF"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* left sidebar: elements + pages */}
        <aside className="w-64 overflow-y-auto border-l border-slate-200 bg-white p-3">
          <button onClick={addText} className="mb-3 w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700">
            + نص
          </button>

          <p className="mb-2 text-xs font-semibold text-slate-500">صفحات المشروع (دوس لإضافتها)</p>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {thumbs.map((t) => (
              <button
                key={t.page}
                onClick={() => {
                  const img = new Image();
                  img.onload = () => addImage(t.src, img.naturalWidth, img.naturalHeight);
                  img.src = t.src;
                }}
                className="rounded border border-slate-200 p-1 hover:border-sky-400"
              >
                <img src={t.src} className="w-full rounded" />
                <span className="block text-[10px] text-slate-400">صفحة {t.page}</span>
              </button>
            ))}
          </div>

          <p className="mb-2 text-xs font-semibold text-slate-500">صفحات التصميم</p>
          <div className="mb-3 flex flex-wrap gap-1">
            {pages.map((_, i) => (
              <button
                key={i}
                onClick={() => setActivePage(i)}
                className={`rounded px-2 py-1 text-xs ${
                  i === activePage ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {i + 1}
              </button>
            ))}
            <button onClick={addPage} className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600">
              +
            </button>
          </div>

          {selected && (
            <div className="rounded-lg border border-slate-200 p-2">
              <p className="mb-2 text-xs font-semibold text-slate-500">العنصر المختار</p>
              {selected.type === "text" && (
                <>
                  <textarea
                    value={selected.text}
                    onChange={(e) => updateElement(selected.id, { text: e.target.value })}
                    className="mb-2 w-full rounded border border-slate-300 p-1 text-sm"
                    rows={2}
                  />
                  <label className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                    حجم الخط
                    <input
                      type="number"
                      value={selected.fontSize}
                      onChange={(e) => updateElement(selected.id, { fontSize: Number(e.target.value) })}
                      className="w-16 rounded border border-slate-300 p-1"
                    />
                  </label>
                  <input
                    type="color"
                    value={selected.color}
                    onChange={(e) => updateElement(selected.id, { color: e.target.value })}
                    className="mb-2 h-8 w-full"
                  />
                </>
              )}
              <label className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                دوران
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selected.rotationDeg}
                  onChange={(e) => updateElement(selected.id, { rotationDeg: Number(e.target.value) })}
                  className="flex-1"
                />
              </label>
              <button onClick={removeSelected} className="w-full rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600">
                حذف العنصر
              </button>
            </div>
          )}
        </aside>

        {/* canvas */}
        <main className="flex flex-1 items-center justify-center overflow-auto bg-slate-200 p-8">
          <div
            ref={canvasRef}
            className="relative bg-white shadow-lg"
            style={{ width: PAGE_W * DISPLAY_SCALE, height: PAGE_H * DISPLAY_SCALE }}
            onPointerDown={(e) => {
              if (e.target === canvasRef.current) setSelectedId(null);
            }}
          >
            {active?.elements.map((el) => (
              <EditorElementView
                key={el.id}
                el={el}
                selected={el.id === selectedId}
                onSelect={() => setSelectedId(el.id)}
                onChange={(patch) => updateElement(el.id, patch)}
                canvasRef={canvasRef}
              />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

function EditorElementView({
  el,
  selected,
  onSelect,
  onChange,
  canvasRef,
}: {
  el: EditorElement;
  selected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<EditorElement>) => void;
  canvasRef: React.RefObject<HTMLDivElement | null>;
}) {
  const dragRef = useRef<{ mode: "move" | "resize" | "rotate"; startX: number; startY: number; orig: EditorElement } | null>(
    null
  );

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      const dxScreen = e.clientX - drag.startX;
      const dyScreen = e.clientY - drag.startY;
      const dx = dxScreen / DISPLAY_SCALE;
      const dy = dyScreen / DISPLAY_SCALE;

      if (drag.mode === "move") {
        onChange({ x: drag.orig.x + dx, y: drag.orig.y + dy });
      } else if (drag.mode === "resize") {
        onChange({
          w: Math.max(20, drag.orig.w + dx * 2),
          h: Math.max(20, drag.orig.h + dy * 2),
        });
      } else if (drag.mode === "rotate" && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const cx = rect.left + drag.orig.x * DISPLAY_SCALE;
        const cy = rect.top + drag.orig.y * DISPLAY_SCALE;
        const angle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
        onChange({ rotationDeg: Math.round(angle + 90) });
      }
    }
    function onUp() {
      dragRef.current = null;
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [onChange, canvasRef]);

  const left = (el.x - el.w / 2) * DISPLAY_SCALE;
  const top = (el.y - el.h / 2) * DISPLAY_SCALE;
  const w = el.w * DISPLAY_SCALE;
  const h = el.h * DISPLAY_SCALE;

  return (
    <div
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect();
        dragRef.current = { mode: "move", startX: e.clientX, startY: e.clientY, orig: el };
      }}
      className={`absolute cursor-move ${selected ? "outline outline-2 outline-sky-500" : ""}`}
      style={{
        left,
        top,
        width: w,
        height: h,
        transform: `rotate(${el.rotationDeg}deg)`,
        touchAction: "none",
      }}
    >
      {el.type === "image" ? (
        <img src={el.src} className="h-full w-full object-contain" draggable={false} />
      ) : (
        <div
          dir="rtl"
          className="flex h-full w-full items-center justify-end overflow-hidden px-1 text-left"
          style={{ fontSize: el.fontSize * DISPLAY_SCALE, color: el.color, fontFamily: "Cairo, sans-serif" }}
        >
          {el.text}
        </div>
      )}

      {selected && (
        <>
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              dragRef.current = { mode: "resize", startX: e.clientX, startY: e.clientY, orig: el };
            }}
            className="absolute -bottom-2 -left-2 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-white bg-sky-500"
            style={{ touchAction: "none" }}
          />
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              dragRef.current = { mode: "rotate", startX: e.clientX, startY: e.clientY, orig: el };
            }}
            className="absolute -top-8 left-1/2 h-4 w-4 -translate-x-1/2 cursor-grab rounded-full border-2 border-white bg-amber-500"
            style={{ touchAction: "none" }}
          />
        </>
      )}
    </div>
  );
}
