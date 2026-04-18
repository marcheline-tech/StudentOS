// Mind map and data table renderers + study technique selector for StudySet.
// Kept separate so StudySet.tsx stays readable.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, RotateCw, Brain, Repeat, Zap, Lightbulb, ChevronRight } from "lucide-react";

export type StudyTechnique =
  | "default"
  | "active_recall"
  | "spaced_repetition"
  | "blurting"
  | "feynman";

export const TECHNIQUE_OPTIONS: {
  value: StudyTechnique;
  label: string;
  blurb: string;
  icon: typeof Brain;
}[] = [
  { value: "default", label: "Standard", blurb: "Balanced study materials", icon: Zap },
  {
    value: "active_recall",
    label: "Active recall",
    blurb: "Force retrieval — best for remembering",
    icon: Brain,
  },
  {
    value: "spaced_repetition",
    label: "Spaced repetition",
    blurb: "Atomic, repeat-friendly cards",
    icon: Repeat,
  },
  {
    value: "blurting",
    label: "Blurting",
    blurb: "Brain-dump prompts with full checklists",
    icon: Lightbulb,
  },
  {
    value: "feynman",
    label: "Feynman",
    blurb: "Explain it like you're teaching a beginner",
    icon: ChevronRight,
  },
];

export function TechniqueSelector({
  value,
  onChange,
}: {
  value: StudyTechnique;
  onChange: (v: StudyTechnique) => void;
}) {
  const current = TECHNIQUE_OPTIONS.find((o) => o.value === value) ?? TECHNIQUE_OPTIONS[0];
  const Icon = current.icon;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="rounded-full">
          <Icon className="h-3.5 w-3.5 mr-1.5" />
          {current.label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Study technique
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {TECHNIQUE_OPTIONS.map((opt) => {
          const ItemIcon = opt.icon;
          return (
            <DropdownMenuItem
              key={opt.value}
              onSelect={(e) => {
                e.preventDefault();
                onChange(opt.value);
              }}
              className="flex items-start gap-2 py-2"
            >
              <span
                className={`h-7 w-7 grid place-items-center rounded-lg shrink-0 ${
                  value === opt.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-foreground/70"
                }`}
              >
                <ItemIcon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-medium leading-tight">{opt.label}</div>
                <div className="text-[11px] text-muted-foreground leading-snug">
                  {opt.blurb}
                </div>
              </div>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ---------------- Mind map renderer ---------------- */

export type MindMap = {
  root: string;
  branches?: { label: string; children?: { label: string; children?: { label: string }[] }[] }[];
};

const BRANCH_TONES = [
  "border-primary/40 bg-primary-soft text-primary",
  "border-amber-400/40 bg-amber-400/10 text-amber-700 dark:text-amber-300",
  "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300",
  "border-sky-400/40 bg-sky-400/10 text-sky-700 dark:text-sky-300",
  "border-rose-400/40 bg-rose-400/10 text-rose-700 dark:text-rose-300",
  "border-violet-400/40 bg-violet-400/10 text-violet-700 dark:text-violet-300",
  "border-teal-400/40 bg-teal-400/10 text-teal-700 dark:text-teal-300",
];

export function MindMapView({
  data,
  onRegen,
  regenerating,
}: {
  data: MindMap;
  onRegen: () => void;
  regenerating: boolean;
}) {
  const branches = data.branches ?? [];
  return (
    <div>
      <div className="rounded-2xl border border-border bg-secondary/30 p-5 md:p-6">
        <div className="mx-auto inline-flex max-w-full items-center gap-2 rounded-2xl bg-primary text-primary-foreground px-4 py-2 shadow-glass mb-5">
          <Brain className="h-4 w-4 shrink-0" />
          <span className="font-medium leading-tight">{data.root}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {branches.map((b, bi) => {
            const tone = BRANCH_TONES[bi % BRANCH_TONES.length];
            return (
              <div
                key={bi}
                className="rounded-xl border border-border bg-background/60 p-3"
              >
                <div className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-sm font-medium ${tone}`}>
                  {b.label}
                </div>
                {b.children && b.children.length > 0 && (
                  <ul className="mt-2 space-y-1.5 pl-1">
                    {b.children.map((c, ci) => (
                      <li key={ci} className="text-sm">
                        <div className="flex items-start gap-1.5">
                          <ChevronRight className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <div className="text-foreground">{c.label}</div>
                            {c.children && c.children.length > 0 && (
                              <ul className="mt-1 space-y-0.5 pl-3 border-l border-dashed border-border">
                                {c.children.map((g, gi) => (
                                  <li
                                    key={gi}
                                    className="text-xs text-muted-foreground pl-1.5"
                                  >
                                    • {g.label}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
          {regenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
          ) : (
            <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          )}
          Regenerate
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Data table renderer ---------------- */

export type DataTable = {
  title: string;
  columns: string[];
  rows: string[][];
};

export function DataTableView({
  data,
  onRegen,
  regenerating,
}: {
  data: DataTable;
  onRegen: () => void;
  regenerating: boolean;
}) {
  const cols = data.columns ?? [];
  const rows = data.rows ?? [];
  return (
    <div>
      <div className="rounded-2xl border border-border overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-secondary/40">
          <h4 className="text-sm font-semibold tracking-tight">{data.title}</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-secondary/30">
                {cols.map((c, i) => (
                  <th
                    key={i}
                    className="text-left font-medium text-foreground/80 px-3 py-2 border-b border-border whitespace-nowrap"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr
                  key={ri}
                  className={ri % 2 === 0 ? "bg-background" : "bg-secondary/20"}
                >
                  {cols.map((_, ci) => (
                    <td
                      key={ci}
                      className="align-top px-3 py-2 border-b border-border/60 text-foreground/90"
                    >
                      {row[ci] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
          {regenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
          ) : (
            <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          )}
          Regenerate
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Empty state ---------------- */

export function StudyEmpty({
  label,
  hasSummary,
  loading,
  onGenerate,
  Icon,
}: {
  label: string;
  hasSummary: boolean;
  loading: boolean;
  onGenerate: () => void;
  Icon: typeof Brain;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border p-8 text-center">
      <div className="h-10 w-10 rounded-xl bg-secondary text-foreground/70 grid place-items-center mx-auto">
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {hasSummary ? `Generate ${label} from this note.` : "Summarize the note first to enable study mode."}
      </p>
      <Button
        className="mt-4 rounded-full shadow-soft"
        disabled={!hasSummary || loading}
        onClick={onGenerate}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
        ) : (
          <Brain className="h-4 w-4 mr-1.5" />
        )}
        Generate {label}
      </Button>
    </div>
  );
}

// Re-export so StudySet doesn't need a separate import for the unused-state helper.
export { useState };
