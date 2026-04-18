import { supabase } from "@/integrations/supabase/client";

export type SharedMCQ = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  pickedIndex: number | null;
};

export type SharedQuizPayload = {
  questions: SharedMCQ[];
  noteTitle?: string;
  authorName?: string;
};

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no l, o, 0, 1
function randomSlug(len = 8): string {
  let s = "";
  const rand = new Uint8Array(len);
  crypto.getRandomValues(rand);
  for (let i = 0; i < len; i++) s += ALPHABET[rand[i] % ALPHABET.length];
  return s;
}

/**
 * Create (or reuse) a public share link for a completed MCQ quiz.
 * If a share for the same studySetId already exists for this user, returns it.
 */
export async function createOrGetQuizShare(args: {
  studySetId: string;
  noteId: string;
  noteTitle?: string;
  authorName?: string;
  scoreCorrect: number;
  scoreTotal: number;
  questions: SharedMCQ[];
}): Promise<{ slug: string; url: string } | null> {
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) throw new Error("Not signed in");

  // Reuse most recent share for this set if any
  const { data: existing } = await supabase
    .from("quiz_shares")
    .select("public_slug")
    .eq("user_id", user.id)
    .eq("study_set_id", args.studySetId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.public_slug) {
    return {
      slug: existing.public_slug,
      url: `${window.location.origin}/q/${existing.public_slug}`,
    };
  }

  // Look up premium status to bake into the shared row
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_premium, premium_until, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const isPremiumNow =
    !!profile?.is_premium &&
    (!profile.premium_until || new Date(profile.premium_until) > new Date());

  const payload: SharedQuizPayload = {
    questions: args.questions,
    noteTitle: args.noteTitle,
    authorName:
      args.authorName ?? profile?.display_name ?? user.email?.split("@")[0],
  };

  // Try a few times in the rare case of slug collision
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = randomSlug(8);
    const { data, error } = await supabase
      .from("quiz_shares")
      .insert({
        user_id: user.id,
        study_set_id: args.studySetId,
        note_id: args.noteId,
        public_slug: slug,
        title: args.noteTitle ?? "Quiz results",
        score_correct: args.scoreCorrect,
        score_total: args.scoreTotal,
        allow_retake: true,
        payload: payload as unknown as Record<string, unknown>,
        is_premium_at_share: isPremiumNow,
      } as never)
      .select("public_slug")
      .single();

    if (!error && data) {
      return {
        slug: data.public_slug,
        url: `${window.location.origin}/q/${data.public_slug}`,
      };
    }
    // unique violation? regenerate slug and retry
    if (error && !/duplicate|unique/i.test(error.message)) throw error;
  }
  return null;
}

export async function fetchPublicShareBySlug(slug: string) {
  const { data, error } = await supabase
    .from("quiz_shares")
    .select(
      "id, public_slug, title, score_correct, score_total, payload, is_premium_at_share, taken_at, created_at"
    )
    .eq("public_slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type LeaderboardEntry = {
  id: string;
  display_name: string | null;
  score_correct: number;
  score_total: number;
  attempted_at: string;
  is_owner?: boolean;
  attempter_user_id?: string | null;
};

export async function fetchLeaderboardForShare(shareId: string): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from("quiz_share_attempts")
    .select("id, display_name, score_correct, score_total, attempted_at, attempter_user_id")
    .eq("share_id", shareId)
    .order("score_correct", { ascending: false })
    .order("attempted_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as LeaderboardEntry[];
}

export async function submitChallengeAttempt(args: {
  shareId: string;
  displayName: string;
  scoreCorrect: number;
  scoreTotal: number;
}): Promise<LeaderboardEntry> {
  const { data: auth } = await supabase.auth.getUser();
  const attempterId = auth.user?.id ?? null;
  const { data, error } = await supabase
    .from("quiz_share_attempts")
    .insert({
      share_id: args.shareId,
      display_name: args.displayName.trim().slice(0, 40) || "Anonymous",
      score_correct: args.scoreCorrect,
      score_total: args.scoreTotal,
      attempter_user_id: attempterId,
    })
    .select("id, display_name, score_correct, score_total, attempted_at, attempter_user_id")
    .single();
  if (error) throw error;
  return data as LeaderboardEntry;
}
