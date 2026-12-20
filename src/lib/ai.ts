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

async function callAiGateway<T>(mode: "explain" | "infographic", text: string): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke("ai-gateway", {
    body: { mode, text },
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
