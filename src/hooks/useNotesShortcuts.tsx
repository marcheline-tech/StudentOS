import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  DEFAULT_BINDINGS,
  mergeBindings,
  type ShortcutBindings,
} from "@/lib/notesShortcuts";

/**
 * Loads the user's custom Notes shortcut bindings from `profiles.notes_shortcuts`
 * and exposes a saver. Falls back to defaults when not signed in or empty.
 *
 * We keep state local-first (instant UI) and persist on save.
 */
export function useNotesShortcuts() {
  const { user } = useAuth();
  const [bindings, setBindings] = useState<ShortcutBindings>(DEFAULT_BINDINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) {
        setBindings(DEFAULT_BINDINGS);
        setLoading(false);
        return;
      }
      setLoading(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("notes_shortcuts")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) console.error("useNotesShortcuts:", error);
      setBindings(mergeBindings(data?.notes_shortcuts));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const save = useCallback(
    async (next: ShortcutBindings) => {
      setBindings(next); // optimistic
      if (!user) return;
      setSaving(true);
      const { error } = await supabase
        .from("profiles")
        .update({ notes_shortcuts: next })
        .eq("user_id", user.id);
      setSaving(false);
      if (error) throw error;
    },
    [user],
  );

  const resetToDefaults = useCallback(async () => {
    await save(DEFAULT_BINDINGS);
  }, [save]);

  return { bindings, loading, saving, save, resetToDefaults };
}
