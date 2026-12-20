import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await signUp(email, password, name);
    setBusy(false);
    if (error) {
      setError(error);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center" dir="rtl">
        <div className="glass-panel max-w-sm p-8">
          <h1 className="mb-2 text-xl font-extrabold text-[var(--ink)]">كدا تمام</h1>
          <p className="mb-6 text-[var(--ink-soft)]">
            لو الإيميل محتاج تأكيد، هيوصلك لينك على {email}. بعد التأكيد تقدر تدخل من صفحة تسجيل الدخول.
          </p>
          <Link to="/login" className="link-accent font-medium">
            روح لصفحة الدخول
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4" dir="rtl">
      <form onSubmit={onSubmit} className="glass-panel w-full max-w-sm p-8">
        <h1 className="mb-1 text-center text-2xl font-extrabold text-[var(--ink)]">حساب جديد</h1>
        <p className="mb-6 text-center text-sm text-[var(--ink-faint)]">خدك دقيقة واحدة وتبدأ · منسّق</p>

        <label className="mb-1 block text-sm text-[var(--ink-soft)]">الاسم</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="glass-input mb-4 w-full px-3 py-2.5"
        />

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
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="glass-input mb-4 w-full px-3 py-2.5"
        />

        {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

        <button type="submit" disabled={busy} className="btn-glow w-full px-4 py-2.5">
          {busy ? "بيتعمل…" : "اعمل حساب"}
        </button>

        <p className="mt-4 text-center text-sm text-[var(--ink-faint)]">
          عندك حساب؟{" "}
          <Link to="/login" className="link-accent font-medium">
            سجّل دخول
          </Link>
        </p>
      </form>
    </div>
  );
}
