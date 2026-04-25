import type { Note } from "@/components/notes/NoteViewer";

export type CachedNote = Note & {
  updated_at?: string | null;
  cached_at: string;
};

const MAX_NOTES = 12;
const KEY_PREFIX = "studentos.offlineNotes";

const keyFor = (userId: string) => `${KEY_PREFIX}.${userId}`;

const canUseStorage = () => typeof window !== "undefined" && "localStorage" in window;

export const getCachedNotes = (userId?: string | null): CachedNote[] => {
  if (!userId || !canUseStorage()) return [];
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CachedNote[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((note) => note?.id && note?.title)
      .sort((a, b) => new Date(b.updated_at ?? b.cached_at).getTime() - new Date(a.updated_at ?? a.cached_at).getTime())
      .slice(0, MAX_NOTES);
  } catch {
    return [];
  }
};

export const getCachedNote = (userId: string | undefined | null, noteId: string): CachedNote | null =>
  getCachedNotes(userId).find((note) => note.id === noteId) ?? null;

export const cacheNote = (userId: string | undefined | null, note: Note & { updated_at?: string | null }) => {
  if (!userId || !canUseStorage()) return;
  try {
    const cached: CachedNote = { ...note, cached_at: new Date().toISOString() };
    const next = [cached, ...getCachedNotes(userId).filter((item) => item.id !== note.id)]
      .sort((a, b) => new Date(b.updated_at ?? b.cached_at).getTime() - new Date(a.updated_at ?? a.cached_at).getTime())
      .slice(0, MAX_NOTES);
    localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // Storage can be unavailable or full; live notes still work normally.
  }
};

export const removeCachedNote = (userId: string | undefined | null, noteId: string) => {
  if (!userId || !canUseStorage()) return;
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(getCachedNotes(userId).filter((note) => note.id !== noteId)));
  } catch {
    // Ignore cache write failures.
  }
};