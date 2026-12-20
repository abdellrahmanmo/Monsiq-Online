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

export interface AiCallout {
  label: string;
  explanation: string;
  /** [ymin, xmin, ymax, xmax], each 0-1000 relative to the image. */
  box: [number, number, number, number];
}

export interface AiAnnotateImageResult {
  title: string;
  callouts: AiCallout[];
}

export interface AiExtractTextResult {
  text: string;
}

type AiMode = "explain" | "infographic" | "generate_similar" | "auto_tag" | "annotate_image" | "extract_text";

async function callAiGateway<T>(
  mode: AiMode,
  body: { text?: string; count?: number; image?: string; mimeType?: string }
): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke("ai-gateway", {
    body: { mode, ...body },
  });
  if (error) {
    return { data: null, error: error.message ?? "فشل الاتصال بخدمة الـ AI." };
  }
  if (data?.error) {
    return { data: null, error: data.error as string };
  }
  return { data: data?.result as T, error: null };
}

/** Strips the "data:image/png;base64," prefix off a data URL, if present. */
function toBase64Payload(dataUrl: string): { data: string; mimeType: string } {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: "image/png", data: dataUrl };
}

export function explainQuestion(text: string) {
  return callAiGateway<AiExplainResult>("explain", { text });
}

export function generateInfographic(text: string) {
  return callAiGateway<AiInfographicResult>("infographic", { text });
}

export function generateSimilarQuestions(text: string, count = 3) {
  return callAiGateway<AiSimilarResult>("generate_similar", { text, count });
}

export function autoTagQuestion(text: string) {
  return callAiGateway<AiAutoTagResult>("auto_tag", { text });
}

/** Locates a handful of key regions in an uploaded image/screenshot so the
 * app can draw numbered callout markers on top of it, like an annotated
 * screenshot. */
export function annotateImage(imageDataUrl: string) {
  const { data, mimeType } = toBase64Payload(imageDataUrl);
  return callAiGateway<AiAnnotateImageResult>("annotate_image", { image: data, mimeType });
}

/** OCRs/reads an uploaded image via Gemini vision — used so a photographed
 * page of text can feed straight into the text-based infographic generator. */
export function extractTextFromImage(imageDataUrl: string) {
  const { data, mimeType } = toBase64Payload(imageDataUrl);
  return callAiGateway<AiExtractTextResult>("extract_text", { image: data, mimeType });
}
