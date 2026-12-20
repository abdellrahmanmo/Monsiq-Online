import { supabase } from "./supabase";

export interface AiExplainResult {
  topic: string;
  skill: string;
  difficulty: string;
  explanation: string;
}

export interface AiInfographicResult {
  title: string;
  subtitle: string;
  accent: string;
  sections: { heading: string; icon: string; points: string[] }[];
  summary: string;
}

export interface AiSimilarResult {
  questions: { text: string; difficulty: string }[];
}

export interface AiAutoTagResult {
  subject: string;
  lesson: string;
  difficulty: "easy" | "medium" | "hard";
}

type AiMode = "explain" | "infographic" | "generate_similar" | "auto_tag";

async function callAiGateway<T>(
  mode: AiMode,
  text: string,
  count?: number
): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke("ai-gateway", {
    body: { mode, text, count },
  });
  if (error) {
    return { data: null, error: error.message ?? "فشل الاتصال بخدمة الـ AI." };
  }
  if (data?.error) {
    return { data: null, error: data.error as string };
  }
  return { data: data?.result as T, error: null };
}

export function explainQuestion(text: string) {
  return callAiGateway<AiExplainResult>("explain", text);
}

export function generateInfographic(text: string) {
  return callAiGateway<AiInfographicResult>("infographic", text);
}

export function generateSimilarQuestions(text: string, count = 3) {
  return callAiGateway<AiSimilarResult>("generate_similar", text, count);
}

export function autoTagQuestion(text: string) {
  return callAiGateway<AiAutoTagResult>("auto_tag", text);
}
