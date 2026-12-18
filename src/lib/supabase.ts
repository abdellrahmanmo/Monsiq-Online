import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  // Fails loudly in the console instead of silently making broken requests —
  // the exact failure mode this whole rebuild is trying to get away from.
  console.error(
    "[monsiq] Missing Supabase env vars. Copy .env.example to .env.local " +
      "(locally) or set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in your " +
      "Vercel project settings."
  );
}

export const supabase = createClient(url ?? "", anonKey ?? "");
