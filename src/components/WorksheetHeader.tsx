type Props = { title: string; subject?: string; teacher?: string; accent?: string };

export function WorksheetHeader({ title, subject, teacher, accent = "#0284c7" }: Props) {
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
