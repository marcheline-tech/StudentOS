/**
 * Notes keyboard shortcuts — shared defaults + persistence.
 *
 * Bindings live on `profiles.notes_shortcuts` (jsonb) so they sync across
 * devices. Shape: { [actionId]: { key: string | null; enabled: boolean } }
 * - `key === null` or `enabled === false` → action is disabled.
 * - Anything missing from the saved object falls back to DEFAULT_BINDINGS.
 */

export type ShortcutAction =
  | "mode_standard"
  | "mode_active_recall"
  | "mode_spaced_repetition"
  | "mode_feynman"
  | "mode_blurting"
  | "gen_quiz"
  | "gen_flashcards"
  | "gen_mindmap"
  | "summarize"
  | "focus_chat";

export type ShortcutBinding = { key: string | null; enabled: boolean };
export type ShortcutBindings = Record<ShortcutAction, ShortcutBinding>;

export type ShortcutGroup = {
  id: "study_modes" | "generate" | "navigation";
  label: string;
  description: string;
  actions: ShortcutAction[];
};

export const SHORTCUT_META: Record<
  ShortcutAction,
  { label: string; defaultKey: string; group: ShortcutGroup["id"]; help?: string }
> = {
  mode_standard:           { label: "Standard mode",       defaultKey: "1", group: "study_modes" },
  mode_active_recall:      { label: "Active recall",       defaultKey: "2", group: "study_modes" },
  mode_spaced_repetition:  { label: "Spaced repetition",   defaultKey: "3", group: "study_modes" },
  mode_feynman:            { label: "Feynman",             defaultKey: "4", group: "study_modes" },
  mode_blurting:           { label: "Blurting",            defaultKey: "5", group: "study_modes" },
  gen_quiz:                { label: "Generate quiz",       defaultKey: "Q", group: "generate" },
  gen_flashcards:          { label: "Generate flashcards", defaultKey: "F", group: "generate" },
  gen_mindmap:             { label: "Generate mind map",   defaultKey: "M", group: "generate" },
  summarize:               { label: "Summarize",           defaultKey: "S", group: "generate" },
  focus_chat:              { label: "Focus AI tutor",      defaultKey: "/", group: "navigation",
                             help: "Works even while another field is focused." },
};

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "study_modes",
    label: "Study modes",
    description: "Switch the active study technique while a note is open.",
    actions: [
      "mode_standard",
      "mode_active_recall",
      "mode_spaced_repetition",
      "mode_feynman",
      "mode_blurting",
    ],
  },
  {
    id: "generate",
    label: "Generate & summarize",
    description: "Trigger AI outputs without leaving the keyboard.",
    actions: ["gen_quiz", "gen_flashcards", "gen_mindmap", "summarize"],
  },
  {
    id: "navigation",
    label: "Navigation",
    description: "Quickly jump around the workspace.",
    actions: ["focus_chat"],
  },
];

export const DEFAULT_BINDINGS: ShortcutBindings = Object.fromEntries(
  (Object.keys(SHORTCUT_META) as ShortcutAction[]).map((id) => [
    id,
    { key: SHORTCUT_META[id].defaultKey, enabled: true } as ShortcutBinding,
  ]),
) as ShortcutBindings;

/** Merge a partial saved object onto defaults so missing keys keep working. */
export const mergeBindings = (saved: unknown): ShortcutBindings => {
  const out: ShortcutBindings = { ...DEFAULT_BINDINGS };
  if (!saved || typeof saved !== "object") return out;
  for (const id of Object.keys(SHORTCUT_META) as ShortcutAction[]) {
    const v = (saved as Record<string, unknown>)[id];
    if (!v || typeof v !== "object") continue;
    const key = (v as { key?: unknown }).key;
    const enabled = (v as { enabled?: unknown }).enabled;
    out[id] = {
      key: typeof key === "string" || key === null ? (key as string | null) : out[id].key,
      enabled: typeof enabled === "boolean" ? enabled : out[id].enabled,
    };
  }
  return out;
};

/** Normalize a KeyboardEvent.key into the form we store/display. */
export const normalizeKey = (k: string): string | null => {
  if (!k) return null;
  if (k === " " || k.toLowerCase() === "space") return "Space";
  if (k.length === 1) return k.toUpperCase();
  // Allow F-keys, Esc, Tab, Enter, etc. through as-is.
  return k;
};

/** Match a pressed key against a stored binding key. Case-insensitive for letters. */
export const keyMatches = (eventKey: string, bound: string | null): boolean => {
  if (!bound) return false;
  const a = normalizeKey(eventKey);
  if (!a) return false;
  return a.toUpperCase() === bound.toUpperCase();
};

/** Find which action (if any) a key event maps to. Returns first conflict winner. */
export const findActionForKey = (
  eventKey: string,
  bindings: ShortcutBindings,
): ShortcutAction | null => {
  for (const id of Object.keys(SHORTCUT_META) as ShortcutAction[]) {
    const b = bindings[id];
    if (b?.enabled && keyMatches(eventKey, b.key)) return id;
  }
  return null;
};

/** Detect duplicate key bindings (only among enabled, non-null keys). */
export const findConflicts = (bindings: ShortcutBindings): ShortcutAction[][] => {
  const groups: Record<string, ShortcutAction[]> = {};
  for (const id of Object.keys(SHORTCUT_META) as ShortcutAction[]) {
    const b = bindings[id];
    if (!b?.enabled || !b.key) continue;
    const k = b.key.toUpperCase();
    (groups[k] ||= []).push(id);
  }
  return Object.values(groups).filter((arr) => arr.length > 1);
};
