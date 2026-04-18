import { supabase } from "@/integrations/supabase/client";

export type SolverAnswer = {
  question_summary: string;
  final_answer: string;
  standard: { steps: string[]; summary: string };
  eli10: { steps: string[]; summary: string };
};

export type SolverSession = {
  id: string;
  created_at: string;
  input_kind: "text" | "image" | "voice" | "mixed";
  prompt: string | null;
  image_path: string | null;
  answer: SolverAnswer | null;
  error: string | null;
};

export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read file"));
    reader.readAsDataURL(file);
  });

/**
 * Optional: upload the image to the solver bucket so it can be re-rendered
 * later in history. Path layout: <user_id>/<timestamp>-<safe-name>
 */
export async function uploadSolverImage(file: File): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return null;
  const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
  const path = `${userId}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from("solver").upload(path, file, {
    contentType: file.type || "image/png",
    upsert: false,
  });
  if (error) {
    console.error("solver upload failed", error);
    return null;
  }
  return path;
}

export async function getSolverImageUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("solver").createSignedUrl(path, 3600);
  if (error) return null;
  return data?.signedUrl ?? null;
}

export async function solveQuestion(input: {
  prompt?: string;
  imageDataUrl?: string;
  imagePath?: string;
}): Promise<{ sessionId: string; answer: SolverAnswer }> {
  const { data, error } = await supabase.functions.invoke("solve-question", { body: input });
  if (error) {
    // supabase wraps non-2xx as FunctionsHttpError; try to surface server message
    const ctx = (error as { context?: Response }).context;
    if (ctx) {
      try {
        const j = await ctx.clone().json();
        throw new Error(j?.error ?? error.message);
      } catch { /* noop */ }
    }
    throw new Error(error.message);
  }
  if (!data?.answer) throw new Error("No answer returned.");
  return data as { sessionId: string; answer: SolverAnswer };
}

export async function listRecentSessions(limit = 10): Promise<SolverSession[]> {
  const { data, error } = await supabase
    .from("solver_sessions")
    .select("id, created_at, input_kind, prompt, image_path, answer, error")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as SolverSession[];
}

export async function deleteSession(id: string): Promise<void> {
  // Best-effort: also remove image from storage
  const { data: row } = await supabase
    .from("solver_sessions").select("image_path").eq("id", id).maybeSingle();
  if (row?.image_path) {
    await supabase.storage.from("solver").remove([row.image_path]);
  }
  const { error } = await supabase.from("solver_sessions").delete().eq("id", id);
  if (error) throw error;
}
