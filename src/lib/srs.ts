// Lightweight SM-2 inspired spaced repetition scheduler.
// Ratings: 'again' | 'hard' | 'good' | 'easy'

export type Rating = "again" | "hard" | "good" | "easy";

export type ReviewState = {
  ease: number;          // ~1.3 .. 3.0
  interval_days: number; // days until next review
  repetitions: number;   // successful reps in a row
  lapses: number;
  last_rating: Rating | null;
  last_reviewed_at: string | null; // ISO
  due_at: string;                  // ISO
};

export const NEW_STATE = (): ReviewState => ({
  ease: 2.5,
  interval_days: 0,
  repetitions: 0,
  lapses: 0,
  last_rating: null,
  last_reviewed_at: null,
  due_at: new Date().toISOString(),
});

// Stable key for a card inside a study set (independent of card ordering changes).
export const cardKey = (front: string, back: string) => {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  return `${norm(front)}::${norm(back)}`.slice(0, 256);
};

const addDays = (iso: string | null, days: number) => {
  const base = iso ? new Date(iso) : new Date();
  const ms = days * 24 * 60 * 60 * 1000;
  return new Date(base.getTime() + ms).toISOString();
};

export const schedule = (prev: ReviewState, rating: Rating): ReviewState => {
  let { ease, interval_days, repetitions, lapses } = prev;
  const now = new Date().toISOString();

  if (rating === "again") {
    repetitions = 0;
    lapses += 1;
    interval_days = 10 / (24 * 60); // ~10 minutes
    ease = Math.max(1.3, ease - 0.2);
  } else {
    if (rating === "hard") {
      ease = Math.max(1.3, ease - 0.15);
      interval_days = repetitions === 0 ? 1 : Math.max(1, interval_days * 1.2);
    } else if (rating === "good") {
      // ease unchanged
      if (repetitions === 0) interval_days = 1;
      else if (repetitions === 1) interval_days = 3;
      else interval_days = Math.round(interval_days * ease);
    } else if (rating === "easy") {
      ease = Math.min(3.0, ease + 0.15);
      if (repetitions === 0) interval_days = 2;
      else if (repetitions === 1) interval_days = 5;
      else interval_days = Math.round(interval_days * ease * 1.3);
    }
    repetitions += 1;
  }

  return {
    ease,
    interval_days,
    repetitions,
    lapses,
    last_rating: rating,
    last_reviewed_at: now,
    due_at: addDays(now, interval_days),
  };
};

export const formatNextDue = (days: number): string => {
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 24 * 60))} min`;
  if (days < 1) return `${Math.round(days * 24)} hr`;
  if (days < 30) return `${Math.round(days)} d`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${(days / 365).toFixed(1)} yr`;
};

export const isDue = (s: ReviewState): boolean =>
  new Date(s.due_at).getTime() <= Date.now();

/** Human-friendly "2h ago" / "in 3d" formatter relative to now. */
export const formatRelative = (iso: string | null): string => {
  if (!iso) return "—";
  const diffMs = new Date(iso).getTime() - Date.now();
  const past = diffMs < 0;
  const abs = Math.abs(diffMs);
  const min = Math.round(abs / 60000);
  if (min < 1) return past ? "just now" : "in <1 min";
  if (min < 60) return past ? `${min} min ago` : `in ${min} min`;
  const hr = Math.round(min / 60);
  if (hr < 24) return past ? `${hr} hr ago` : `in ${hr} hr`;
  const day = Math.round(hr / 24);
  if (day < 30) return past ? `${day} d ago` : `in ${day} d`;
  const mo = Math.round(day / 30);
  if (mo < 12) return past ? `${mo} mo ago` : `in ${mo} mo`;
  const yr = (day / 365).toFixed(1);
  return past ? `${yr} yr ago` : `in ${yr} yr`;
};

/** Absolute calendar date for tooltips, e.g. "Apr 18, 2026, 4:32 PM". */
export const formatAbsolute = (iso: string | null): string => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};
