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
  // Use SECURITY DEFINER RPC so we can read a shared quiz publicly without
  // exposing user_id / note_id to anyone with a slug.
  const { data, error } = await (supabase.rpc as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: Array<Record<string, unknown>> | null; error: unknown }>)(
    "get_public_quiz_share",
    { _slug: slug },
  );
  if (error) throw error as Error;
  return (data?.[0] ?? null) as Record<string, unknown> | null;
}

/**
 * Builds the public "challenge" URL — the one designed to be pasted into
 * social/chat apps. It points at the quiz-share edge function which:
 *  - serves rich Open Graph meta tags + a generated preview image to bots
 *  - 302-redirects real users to the SPA route /q/<slug>
 *
 * The current window origin is forwarded as ?origin= so the edge function
 * knows where to send humans (works in preview, prod, and custom domains).
 */
export function buildChallengeShareUrl(slug: string): string {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const base = supabaseUrl
    ? supabaseUrl.replace(/\/$/, "")
    : `https://${projectId}.supabase.co`;
  const origin = encodeURIComponent(window.location.origin);
  return `${base}/functions/v1/quiz-share/${slug}?origin=${origin}`;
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

const FINGERPRINT_KEY = "studentos.attempterFingerprint";

/**
 * Stable per-browser identifier for anonymous attempters. Stored in
 * localStorage; not a hard guarantee (clearable) but blocks casual
 * leaderboard spamming alongside the DB unique index.
 */
export function getAttempterFingerprint(): string {
  try {
    let fp = localStorage.getItem(FINGERPRINT_KEY);
    if (!fp) {
      const buf = new Uint8Array(16);
      crypto.getRandomValues(buf);
      fp = Array.from(buf).map((b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(FINGERPRINT_KEY, fp);
    }
    return fp;
  } catch {
    // localStorage blocked — fall back to a per-session random id
    return "ephemeral-" + Math.random().toString(36).slice(2);
  }
}

/**
 * Returns the existing attempt for the current viewer (signed-in user OR
 * anonymous fingerprint) on a given share, or null if they haven't played yet.
 */
export async function fetchMyAttemptForShare(
  shareId: string
): Promise<LeaderboardEntry | null> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id ?? null;

  let query = supabase
    .from("quiz_share_attempts")
    .select("id, display_name, score_correct, score_total, attempted_at, attempter_user_id")
    .eq("share_id", shareId)
    .limit(1);

  if (userId) {
    query = query.eq("attempter_user_id", userId);
  } else {
    const fp = getAttempterFingerprint();
    query = query.is("attempter_user_id", null).eq("fingerprint", fp);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data as LeaderboardEntry | null) ?? null;
}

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

export class AlreadyAttemptedError extends Error {
  constructor() {
    super("You've already submitted a score for this challenge.");
    this.name = "AlreadyAttemptedError";
  }
}

export async function submitChallengeAttempt(args: {
  shareId: string;
  displayName: string;
  scoreCorrect: number;
  scoreTotal: number;
}): Promise<LeaderboardEntry> {
  const { data: auth } = await supabase.auth.getUser();
  const attempterId = auth.user?.id ?? null;
  const fingerprint = attempterId ? null : getAttempterFingerprint();

  const { data, error } = await supabase
    .from("quiz_share_attempts")
    .insert({
      share_id: args.shareId,
      display_name: args.displayName.trim().slice(0, 40) || "Anonymous",
      score_correct: args.scoreCorrect,
      score_total: args.scoreTotal,
      attempter_user_id: attempterId,
      fingerprint,
    } as never)
    .select("id, display_name, score_correct, score_total, attempted_at, attempter_user_id")
    .single();
  if (error) {
    // 23505 = unique_violation — they already submitted under this share
    if ((error as { code?: string }).code === "23505" || /duplicate|unique/i.test(error.message)) {
      throw new AlreadyAttemptedError();
    }
    throw error;
  }
  return data as LeaderboardEntry;
}
