import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await signIn(email, password);
    setBusy(false);
    if (error) {
      setError(error);
      return;
    }
    navigate("/", { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4" dir="rtl">
      <form onSubmit={onSubmit} className="glass-panel w-full max-w-sm p-8">
        <h1 className="mb-1 text-center text-2xl font-extrabold text-[var(--ink)]">منسّق</h1>
        <p className="mb-6 text-center text-sm text-[var(--ink-faint)]">سجّل دخولك عشان تكمّل مشاريعك</p>

        <label className="mb-1 block text-sm text-[var(--ink-soft)]">البريد الإلكتروني</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="glass-input mb-4 w-full px-3 py-2.5"
        />

        <label className="mb-1 block text-sm text-[var(--ink-soft)]">كلمة المرور</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="glass-input mb-4 w-full px-3 py-2.5"
        />

        {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

        <button type="submit" disabled={busy} className="btn-glow w-full px-4 py-2.5">
          {busy ? "بيدخل…" : "دخول"}
        </button>

        <p className="mt-4 text-center text-sm text-[var(--ink-faint)]">
          لسه معملتش حساب؟{" "}
          <Link to="/signup" className="link-accent font-medium">
            اعمل حساب
          </Link>
        </p>
      </form>
    </div>
  );
}
