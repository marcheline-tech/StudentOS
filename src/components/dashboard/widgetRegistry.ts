// Central registry of every customizable section on the dashboard.
// Each entry pairs an id (persisted in profiles.dashboard_layout)
// with its column span on the lg widget grid (out of 6) and a label.

export type WidgetId =
  | "stats"
  | "actions"
  | "today_summary"
  | "recent_notes"
  | "study_plan"
  | "upcoming_events"
  | "tasks"
  | "due_today"
  | "weakest_note"
  | "challenges"
  | "philosopher_quote"
  | "referral"
  | "billing"
  | "feedback";

export type WidgetMeta = {
  id: WidgetId;
  label: string;
  description: string;
  /** Column span (out of 6) when rendered inside the widget grid. Full-width sections (stats/actions/today/challenges) span 6. */
  span: 2 | 3 | 4 | 6;
};

export const WIDGETS: WidgetMeta[] = [
  { id: "today_summary", label: "Today summary", description: "Plan progress, open tasks, next event", span: 6 },
  { id: "stats", label: "Stats row", description: "Streak, XP, mastery", span: 6 },
  { id: "actions", label: "Quick actions", description: "Shortcuts to notes, solver, tasks…", span: 6 },
  { id: "due_today", label: "Due today", description: "Flashcards ready for review", span: 2 },
  { id: "tasks", label: "Tasks", description: "Top open tasks", span: 2 },
  { id: "upcoming_events", label: "Upcoming events", description: "Next calendar entries", span: 2 },
  { id: "recent_notes", label: "Recent notes", description: "Most recently edited notes", span: 4 },
  { id: "study_plan", label: "Study plan", description: "Active plan progress", span: 2 },
  { id: "weakest_note", label: "Weakest note", description: "Where to focus next", span: 2 },
  { id: "philosopher_quote", label: "Daily wisdom", description: "Philosopher quote of the day", span: 2 },
  { id: "challenges", label: "Challenges", description: "Weekly community challenges", span: 6 },
  { id: "referral", label: "Invite friends", description: "Share your referral code", span: 3 },
  { id: "billing", label: "Billing", description: "Subscription status", span: 3 },
  { id: "feedback", label: "Feedback", description: "Send us a note", span: 2 },
];


export const DEFAULT_ORDER: WidgetId[] = WIDGETS.map((w) => w.id);

export type DashboardLayout = {
  order?: WidgetId[];
  hidden?: WidgetId[];
};

/** Merge a stored layout with the registry so newly added widgets always appear. */
export const resolveLayout = (layout: DashboardLayout | null | undefined) => {
  const stored = (layout?.order ?? []).filter((id): id is WidgetId =>
    DEFAULT_ORDER.includes(id),
  );
  const missing = DEFAULT_ORDER.filter((id) => !stored.includes(id));
  const order = [...stored, ...missing];
  const hidden = new Set<WidgetId>((layout?.hidden ?? []).filter((id): id is WidgetId => DEFAULT_ORDER.includes(id)));
  return { order, hidden };
};

export const widgetMeta = (id: WidgetId) => WIDGETS.find((w) => w.id === id)!;
