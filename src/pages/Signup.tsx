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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center" dir="rtl">
        <div className="max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
          <h1 className="mb-2 text-xl font-bold text-slate-800">كدا تمام</h1>
          <p className="mb-6 text-slate-600">
            لو الإيميل محتاج تأكيد، هيوصلك لينك على {email}. بعد التأكيد تقدر تدخل من صفحة تسجيل الدخول.
          </p>
          <Link to="/login" className="font-medium text-sky-600 hover:underline">
            روح لصفحة الدخول
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4" dir="rtl">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <h1 className="mb-6 text-center text-2xl font-bold text-slate-800">حساب جديد · منسق</h1>

        <label className="mb-1 block text-sm text-slate-600">الاسم</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-sky-500"
        />

        <label className="mb-1 block text-sm text-slate-600">البريد الإلكتروني</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-sky-500"
        />

        <label className="mb-1 block text-sm text-slate-600">كلمة المرور</label>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-sky-500"
        />

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
        >
          {busy ? "بيتعمل…" : "اعمل حساب"}
        </button>

        <p className="mt-4 text-center text-sm text-slate-500">
          عندك حساب؟{" "}
          <Link to="/login" className="font-medium text-sky-600 hover:underline">
            سجّل دخول
          </Link>
        </p>
      </form>
    </div>
  );
}
