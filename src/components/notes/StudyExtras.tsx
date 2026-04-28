// Mind map and data table renderers + study technique selector for StudySet.
// Kept separate so StudySet.tsx stays readable.
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, RotateCw, Brain, Repeat, Zap, Lightbulb, ChevronRight, ChevronDown, Focus, Search, X } from "lucide-react";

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

const BRANCH_TONES = ["bg-primary text-primary-foreground", "bg-secondary text-secondary-foreground", "bg-accent text-accent-foreground"];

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
  const [expanded, setExpanded] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(branches.map((_, index) => [index, true])),
  );
  const [focused, setFocused] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const matchingBranchIndex = useMemo(() => {
    if (!normalizedQuery) return null;
    return branches.findIndex((branch) => {
      const childText = branch.children
        ?.flatMap((child) => [child.label, ...(child.children?.map((grandchild) => grandchild.label) ?? [])])
        .join(" ") ?? "";
      return `${branch.label} ${childText}`.toLowerCase().includes(normalizedQuery);
    });
  }, [branches, normalizedQuery]);

  useEffect(() => {
    if (!normalizedQuery || matchingBranchIndex === null || matchingBranchIndex < 0) return;
    setFocused(matchingBranchIndex);
    setExpanded((prev) => ({ ...prev, [matchingBranchIndex]: true }));
  }, [matchingBranchIndex, normalizedQuery]);

  const visibleBranches = focused === null ? branches : branches.filter((_, index) => index === focused);

  return (
    <div>
      <div className="rounded-2xl border border-border bg-secondary/30 p-4 md:p-6 overflow-hidden">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-primary text-primary-foreground px-4 py-2 shadow-glass">
            <Brain className="h-4 w-4 shrink-0" />
            <span className="font-medium leading-tight truncate">{data.root}</span>
          </div>
          {focused !== null && (
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setFocused(null)}>
              Show all
            </Button>
          )}
        </div>

        <div className="mt-4 max-w-xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search concepts"
              variant="glow"
              className="h-11 rounded-full pl-9 pr-10"
            />
            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full"
                onClick={() => {
                  setQuery("");
                  setFocused(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          {normalizedQuery && matchingBranchIndex === -1 && (
            <p className="mt-2 text-xs text-muted-foreground">No matching concept found.</p>
          )}
        </div>

        <div className="relative mt-5 grid gap-3 lg:grid-cols-2">
          {visibleBranches.map((b) => {
            const bi = branches.indexOf(b);
            const tone = BRANCH_TONES[bi % BRANCH_TONES.length];
            const isExpanded = expanded[bi] ?? true;
            return (
              <div
                key={bi}
                className="rounded-xl border border-border bg-background/80 p-3 shadow-soft transition hover:border-foreground/20"
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => ({ ...prev, [bi]: !isExpanded }))}
                    className={`inline-flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm font-medium ${tone}`}
                  >
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{b.label}</span>
                  </button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full shrink-0" onClick={() => setFocused(bi)}>
                    <Focus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {isExpanded && b.children && b.children.length > 0 && (
                  <ul className="mt-3 space-y-2 pl-1">
                    {b.children.map((c, ci) => (
                      <li key={ci} className="text-sm">
                        <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-secondary/30 p-2">
                          <ChevronRight className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <div className="text-foreground leading-snug">{c.label}</div>
                            {c.children && c.children.length > 0 && (
                              <ul className="mt-2 grid gap-1 pl-3 border-l border-dashed border-border">
                                {c.children.map((g, gi) => (
                                  <li
                                    key={gi}
                                    className="rounded-md bg-background/70 px-2 py-1 text-xs text-muted-foreground"
                                  >
                                    {g.label}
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
