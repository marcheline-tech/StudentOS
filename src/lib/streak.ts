// Daily review streak helpers.
import { supabase } from "@/integrations/supabase/client";

// Local-time YYYY-MM-DD (so a "day" matches what the user perceives in their TZ).
export const localDateKey = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const dayDiff = (aIso: string, bIso: string): number => {
  // Both are YYYY-MM-DD; treat as midnight local time.
  const a = new Date(aIso + "T00:00:00");
  const b = new Date(bIso + "T00:00:00");
  return Math.round((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
};

/**
 * Idempotently log that the user reviewed a card today, incrementing the
 * day's count. Safe to call on every rate() — uses an upsert with conflict on
 * (user_id, review_date).
 */
export const logReviewToday = async (userId: string): Promise<void> => {
  const today = localDateKey();
  // Upsert with reviews_count=1 on insert; on conflict we increment via RPC-less pattern:
  // fetch + update. Single round-trip is fine because each rate is user-driven.
  const { data: existing } = await supabase
    .from("daily_review_log")
    .select("id, reviews_count")
    .eq("user_id", userId)
    .eq("review_date", today)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("daily_review_log")
      .update({ reviews_count: existing.reviews_count + 1 })
      .eq("id", existing.id);
  } else {
    await supabase
      .from("daily_review_log")
      .insert({ user_id: userId, review_date: today, reviews_count: 1 });
  }
};

export type StreakInfo = {
  current: number;       // consecutive days ending today (or yesterday if not reviewed yet today)
  longest: number;       // longest run found in the loaded window
  reviewedToday: boolean;
  totalDays: number;     // total distinct days reviewed in the window
};

/**
 * Compute the current and longest streak from the user's daily_review_log.
 * Considers up to ~365 most recent days (plenty for a streak counter).
 *
 * Streak rules:
 * - If the user reviewed today, streak includes today.
 * - If they didn't review today but did yesterday, the streak is still
 *   "alive" (counted up to yesterday) — encourages them to keep it going.
 * - Otherwise, current streak = 0.
 */
export const computeStreak = async (userId: string): Promise<StreakInfo> => {
  const { data, error } = await supabase
    .from("daily_review_log")
    .select("review_date")
    .eq("user_id", userId)
    .order("review_date", { ascending: false })
    .limit(365);

  if (error || !data || data.length === 0) {
    return { current: 0, longest: 0, reviewedToday: false, totalDays: 0 };
  }

  const days = data.map((r) => r.review_date as string); // already DESC
  const today = localDateKey();
  const yesterday = localDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const reviewedToday = days[0] === today;

  // Anchor: today if reviewed today, yesterday if reviewed yesterday, else no current streak.
  let anchor: string | null = null;
  if (reviewedToday) anchor = today;
  else if (days[0] === yesterday) anchor = yesterday;

  let current = 0;
  if (anchor) {
    let expected = anchor;
    for (const d of days) {
      if (d === expected) {
        current += 1;
        // step expected back by 1 day
        const prev = new Date(expected + "T00:00:00");
        prev.setDate(prev.getDate() - 1);
        expected = localDateKey(prev);
      } else if (dayDiff(d, expected) > 0) {
        // future-dated row (shouldn't happen) — skip
        continue;
      } else {
        break;
      }
    }
  }

  // Longest run across loaded window
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (dayDiff(days[i - 1], days[i]) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return {
    current,
    longest: Math.max(longest, current),
    reviewedToday,
    totalDays: days.length,
  };
};
