export type TemplateId = "banner" | "stripe" | "frame";

type Props = { title: string; subject?: string; teacher?: string; accent?: string; template?: TemplateId };

export function WorksheetHeader({ title, subject, teacher, accent = "#0284c7", template = "banner" }: Props) {
  if (template === "stripe") {
    return (
      <div className="relative overflow-hidden rounded-t-xl bg-white px-6 py-5">
        <div className="absolute inset-y-0 right-0 w-2" style={{ background: accent }} />
        <h2 className="text-lg font-bold" style={{ color: accent }}>
          {title}
        </h2>
        <div className="mt-1 flex items-center justify-between text-sm text-slate-500">
          <span>{subject}</span>
          {teacher && <span>أ/ {teacher}</span>}
        </div>
      </div>
    );
  }

  if (template === "frame") {
    return (
      <div className="rounded-t-xl border-2 border-b-0 p-5 text-center" style={{ borderColor: accent }}>
        <h2 className="text-xl font-extrabold" style={{ color: accent }}>
          {title}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {subject}
          {teacher ? ` · أ/ ${teacher}` : ""}
        </p>
      </div>
    );
  }

  // "banner" (default)
  return (
    <div
      className="flex items-center justify-between rounded-t-xl px-6 py-4 text-white"
      style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
    >
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {subject && <p className="text-sm opacity-90">{subject}</p>}
      </div>
      {teacher && <p className="text-sm opacity-90">أ/ {teacher}</p>}
    </div>
  );
}

export function WorksheetFooter({ page, total }: { page: number; total: number }) {
  return (
    <div className="flex items-center justify-between rounded-b-xl border-t border-slate-200 bg-slate-50 px-6 py-2 text-xs text-slate-500">
      <span>منسق — Monsiq</span>
      <span>صفحة {page} من {total}</span>
    </div>
  );
}
