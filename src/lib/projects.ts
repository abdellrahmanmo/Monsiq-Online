import { supabase } from "./supabase";

export type ProjectSnap = {
  selectedPages: number[];
  numPages: number;
  accent?: string;
  template?: "banner" | "stripe" | "frame";
};

export const TEMPLATE_PRESETS: { id: "banner" | "stripe" | "frame"; name: string }[] = [
  { id: "banner", name: "شريط ملوّن" },
  { id: "stripe", name: "خط جانبي" },
  { id: "frame", name: "إطار متوسّط" },
];

export const ACCENT_PRESETS = [
  { name: "سماوي", value: "#0284c7" },
  { name: "أخضر", value: "#059669" },
  { name: "بنفسجي", value: "#7c3aed" },
  { name: "برتقالي", value: "#ea580c" },
  { name: "كحلي", value: "#1e3a8a" },
];

export type ProjectRow = {
  id: string;
  owner: string;
  name: string;
  snap: ProjectSnap;
  pdf_path: string | null;
  created_at: string;
  updated_at: string;
};

export async function listProjects(): Promise<{ data: ProjectRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });
  return { data: (data as ProjectRow[]) ?? [], error: error?.message ?? null };
}

export async function createProject(name: string): Promise<{ data: ProjectRow | null; error: string | null }> {
  const { data: userData } = await supabase.auth.getUser();
  const owner = userData.user?.id;
  if (!owner) return { data: null, error: "لازم تكون مسجّل دخول" };

  const { data, error } = await supabase
    .from("projects")
    .insert({ owner, name, snap: { selectedPages: [], numPages: 0 } })
    .select()
    .single();

  return { data: (data as ProjectRow) ?? null, error: error?.message ?? null };
}

export async function updateProjectSnap(
  id: string,
  snap: ProjectSnap,
  pdfPath?: string
): Promise<{ error: string | null }> {
  const patch: Partial<ProjectRow> = { snap };
  if (pdfPath) patch.pdf_path = pdfPath;
  const { error } = await supabase.from("projects").update(patch).eq("id", id);
  return { error: error?.message ?? null };
}

export async function uploadProjectPdf(
  projectId: string,
  file: File
): Promise<{ path: string | null; error: string | null }> {
  const { data: userData } = await supabase.auth.getUser();
  const owner = userData.user?.id;
  if (!owner) return { path: null, error: "لازم تكون مسجّل دخول" };

  const path = `${owner}/${projectId}/${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from("project-files").upload(path, file, {
    upsert: true,
  });
  if (error) return { path: null, error: error.message };
  return { path, error: null };
}

export async function downloadProjectPdf(path: string): Promise<{ data: Blob | null; error: string | null }> {
  const { data, error } = await supabase.storage.from("project-files").download(path);
  return { data, error: error?.message ?? null };
}
