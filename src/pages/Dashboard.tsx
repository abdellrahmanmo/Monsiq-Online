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
    <div className="app-shell" dir="rtl">
      <header className="glass-header">
        <h1 className="text-xl font-extrabold text-[var(--ink)]">منسّق</h1>
        <div className="flex items-center gap-5 text-sm text-[var(--ink-soft)]">
          <Link to="/questions" className="link-accent font-medium">
            بنك الأسئلة
          </Link>
          <Link to="/image-cleanup" className="link-accent font-medium">
            تنظيف الصور
          </Link>
          <Link to="/infographic" className="link-accent font-medium">
            ✨ انفوجرافيك AI
          </Link>
          <Link to="/slides" className="link-accent font-medium">
            اسلايدات
          </Link>
          <span className="hidden text-[var(--ink-faint)] sm:inline">{user?.email}</span>
          <button onClick={() => signOut()} className="text-[var(--danger)] hover:underline">
            خروج
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--ink)]">مشاريعك</h2>
          <button onClick={onNewProject} disabled={creating} className="btn-glow px-4 py-2">
            {creating ? "بيتعمل…" : "+ مشروع جديد"}
          </button>
        </div>

        {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

        {loading ? (
          <p className="text-[var(--ink-faint)]">بيحمّل…</p>
        ) : projects.length === 0 ? (
          <p className="glass-panel-soft border-dashed p-8 text-center text-[var(--ink-faint)]">
            لسه معملتش أي مشروع. دوس "+ مشروع جديد" وابدأ.
          </p>
        ) : (
          <ul className="space-y-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/project/${p.id}`}
                  className="glass-panel flex items-center justify-between p-4 transition hover:border-[var(--accent-a)]"
                >
                  <span className="font-medium text-[var(--ink)]">{p.name}</span>
                  <span className="text-xs text-[var(--ink-faint)]">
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
