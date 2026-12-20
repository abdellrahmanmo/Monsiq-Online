import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createProject, listProjects, type ProjectRow } from "../lib/projects";

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function refresh() {
    setLoading(true);
    const { data, error } = await listProjects();
    if (error) setError(error);
    setProjects(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onNewProject() {
    setCreating(true);
    const { error } = await createProject("مشروع جديد");
    setCreating(false);
    if (error) {
      setError(error);
      return;
    }
    await refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-xl font-bold text-slate-800">منسق</h1>
        <div className="flex items-center gap-4 text-sm text-slate-500">
          <Link to="/questions" className="font-medium text-sky-600 hover:underline">
            بنك الأسئلة
          </Link>
          <Link to="/image-cleanup" className="font-medium text-sky-600 hover:underline">
            تنظيف الصور
          </Link>
          <Link to="/infographic" className="font-medium text-sky-600 hover:underline">
            ✨ انفوجرافيك AI
          </Link>
          <span>{user?.email}</span>
          <button onClick={() => signOut()} className="text-red-600 hover:underline">
            خروج
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-700">مشاريعك</h2>
          <button
            onClick={onNewProject}
            disabled={creating}
            className="rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {creating ? "بيتعمل…" : "+ مشروع جديد"}
          </button>
        </div>

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-slate-500">بيحمّل…</p>
        ) : projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            لسه معملتش أي مشروع. دوس "+ مشروع جديد" وابدأ.
          </p>
        ) : (
          <ul className="space-y-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/project/${p.id}`}
                  className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-sky-300"
                >
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="text-xs text-slate-400">
                    {new Date(p.updated_at).toLocaleString("ar-EG")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
