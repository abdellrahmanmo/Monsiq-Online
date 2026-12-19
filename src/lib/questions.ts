import { supabase } from "./supabase";

export type QuestionRow = {
  id: string;
  added_by: string | null;
  subject: string | null;
  lesson: string | null;
  difficulty: "easy" | "medium" | "hard";
  text: string;
  created_at: string;
};

export async function listQuestions(search?: string): Promise<{ data: QuestionRow[]; error: string | null }> {
  let query = supabase.from("questions").select("*").order("created_at", { ascending: false }).limit(100);
  if (search && search.trim()) {
    query = query.or(`text.ilike.%${search}%,subject.ilike.%${search}%,lesson.ilike.%${search}%`);
  }
  const { data, error } = await query;
  return { data: (data as QuestionRow[]) ?? [], error: error?.message ?? null };
}

export async function addQuestion(input: {
  subject: string;
  lesson: string;
  difficulty: "easy" | "medium" | "hard";
  text: string;
}): Promise<{ error: string | null }> {
  const { data: userData } = await supabase.auth.getUser();
  const added_by = userData.user?.id;
  if (!added_by) return { error: "لازم تكون مسجّل دخول" };

  const { error } = await supabase.from("questions").insert({ ...input, added_by });
  return { error: error?.message ?? null };
}

export async function deleteQuestion(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("questions").delete().eq("id", id);
  return { error: error?.message ?? null };
}
