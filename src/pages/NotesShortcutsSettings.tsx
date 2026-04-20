import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Keyboard, Loader2, RotateCcw, X } from "lucide-react";
import {
  DEFAULT_BINDINGS,
  SHORTCUT_GROUPS,
  SHORTCUT_META,
  findConflicts,
  normalizeKey,
  type ShortcutAction,
  type ShortcutBindings,
} from "@/lib/notesShortcuts";
import { useNotesShortcuts } from "@/hooks/useNotesShortcuts";
import { cn } from "@/lib/utils";

const NotesShortcutsSettings = () => {
  const { bindings: saved, loading, saving, save, resetToDefaults } = useNotesShortcuts();
  const [draft, setDraft] = useState<ShortcutBindings>(DEFAULT_BINDINGS);
  const [recordingFor, setRecordingFor] = useState<ShortcutAction | null>(null);

  // Sync local draft when the saved value loads / refreshes
  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(saved),
    [draft, saved],
  );

  const conflicts = useMemo(() => findConflicts(draft), [draft]);
  const conflictKeys = useMemo(() => {
    const set = new Set<ShortcutAction>();
    conflicts.forEach((g) => g.forEach((id) => set.add(id)));
    return set;
  }, [conflicts]);

  // Capture the next keypress for the action being rebound.
  const recordingRef = useRef(recordingFor);
  recordingRef.current = recordingFor;
  useEffect(() => {
    if (!recordingFor) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingFor(null);
        return;
      }
      if (e.key === "Tab" || e.key === "Shift" || e.key === "Control" || e.key === "Alt" || e.key === "Meta") {
        return;
      }
      const k = normalizeKey(e.key);
      if (!k) return;
      const id = recordingRef.current!;
      setDraft((prev) => ({ ...prev, [id]: { key: k, enabled: true } }));
      setRecordingFor(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recordingFor]);

  const onToggle = (id: ShortcutAction, enabled: boolean) => {
    setDraft((prev) => ({ ...prev, [id]: { ...prev[id], enabled } }));
  };

  const onClear = (id: ShortcutAction) => {
    setDraft((prev) => ({ ...prev, [id]: { key: null, enabled: false } }));
  };

  const onResetOne = (id: ShortcutAction) => {
    setDraft((prev) => ({
      ...prev,
      [id]: { key: SHORTCUT_META[id].defaultKey, enabled: true },
    }));
  };

  const handleSave = async () => {
    try {
      await save(draft);
      toast.success("Shortcuts saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save shortcuts");
    }
  };

  const handleReset = async () => {
    try {
      await resetToDefaults();
      toast.success("Restored defaults");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reset");
    }
  };

  return (
    <div className="container max-w-3xl px-4 animate-fade-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-6">
        <div className="min-w-0">
          <Link
            to="/notes"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3 w-3" /> Back to Notes
          </Link>
          <h1 className="mt-2 text-2xl md:text-3xl font-semibold tracking-tight flex items-center gap-2">
            <Keyboard className="h-6 w-6" /> Notes shortcuts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Rebind, disable, or reset the keyboard shortcuts used in the Notes workspace.
            Changes sync across your devices.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass rounded-2xl p-12 grid place-items-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {conflicts.length > 0 && (
            <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Some shortcuts share the same key. Pressing the key will only trigger the
              first matching action.
            </div>
          )}

          <div className="space-y-5">
            {SHORTCUT_GROUPS.map((group) => (
              <section key={group.id} className="glass rounded-2xl p-5">
                <div className="pb-3">
                  <h2 className="text-sm font-semibold tracking-tight">{group.label}</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">{group.description}</p>
                </div>
                <div className="divide-y divide-border/60">
                  {group.actions.map((id) => {
                    const meta = SHORTCUT_META[id];
                    const b = draft[id];
                    const isRecording = recordingFor === id;
                    const conflicted = conflictKeys.has(id);
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-2 last:pb-1"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{meta.label}</div>
                          {meta.help && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {meta.help}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRecordingFor(isRecording ? null : id)}
                            disabled={!b.enabled}
                            className={cn(
                              "min-w-[88px] h-8 px-3 rounded-lg border text-xs font-mono transition-colors",
                              isRecording
                                ? "border-primary bg-primary/10 text-primary animate-pulse"
                                : conflicted
                                ? "border-destructive/50 bg-destructive/5 text-destructive hover:bg-destructive/10"
                                : "border-border bg-foreground/5 text-foreground hover:bg-foreground/10",
                              !b.enabled && "opacity-40 cursor-not-allowed",
                            )}
                            aria-label={`Rebind ${meta.label}`}
                          >
                            {isRecording
                              ? "Press a key…"
                              : b.key
                              ? b.key
                              : "Unset"}
                          </button>

                          {b.key && b.enabled && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
                              onClick={() => onClear(id)}
                              aria-label={`Clear ${meta.label} shortcut`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
                            onClick={() => onResetOne(id)}
                            aria-label={`Reset ${meta.label} to default (${meta.defaultKey})`}
                            title={`Reset to ${meta.defaultKey}`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>

                          <Switch
                            checked={b.enabled}
                            onCheckedChange={(v) => onToggle(id, v)}
                            aria-label={`Toggle ${meta.label}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Sticky action bar */}
          <div className="sticky bottom-4 mt-6">
            <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full text-muted-foreground"
                onClick={handleReset}
                disabled={saving}
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Restore defaults
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  onClick={() => setDraft(saved)}
                  disabled={!dirty || saving}
                >
                  Discard
                </Button>
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={handleSave}
                  disabled={!dirty || saving}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : null}
                  Save changes
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NotesShortcutsSettings;
