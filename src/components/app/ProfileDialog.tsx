// Full-featured profile dialog. Opens from the bottom-of-sidebar profile card.
// Shows: editable first/last name, usage statistics, and premium status.
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Crown,
  Flame,
  Hourglass,
  ListTodo,
  Loader2,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { openPremiumCheckout } from "@/lib/paddle";
import { computeStreak } from "@/lib/streak";
import { fetchTotalXp, levelFromXp } from "@/lib/xp";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Stats = {
  notes: number;
  studySets: number;
  flashcardsReviewed: number;
  tasksDone: number;
  mcqTotal: number;
  mcqCorrect: number;
  xp: number;
  streak: number;
};

const daysBetween = (futureIso: string | null | undefined): number | null => {
  if (!futureIso) return null;
  const ms = new Date(futureIso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
};

export function ProfileDialog({ open, onOpenChange }: Props) {
  const { user, profile, refreshProfile } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [opening, setOpening] = useState<"monthly" | "yearly" | null>(null);

  // Seed editable fields when opening / profile changes.
  useEffect(() => {
    if (!open) return;
    setFirstName(profile?.first_name ?? "");
    setLastName(profile?.last_name ?? "");
  }, [open, profile?.first_name, profile?.last_name]);

  // Load usage stats whenever the dialog opens.
  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    setLoadingStats(true);
    void (async () => {
      const [
        notesRes,
        studySetsRes,
        reviewsRes,
        tasksDoneRes,
        mcqRes,
        xp,
        streak,
      ] = await Promise.all([
        supabase.from("notes").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("study_sets").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("flashcard_reviews").select("repetitions").eq("user_id", user.id),
        supabase.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "done"),
        supabase.from("mcq_attempts").select("is_correct").eq("user_id", user.id),
        fetchTotalXp(),
        computeStreak(user.id),
      ]);
      if (cancelled) return;
      const flashcardsReviewed =
        reviewsRes.data?.reduce((n, r) => n + (r.repetitions ?? 0), 0) ?? 0;
      const mcqTotal = mcqRes.data?.length ?? 0;
      const mcqCorrect = mcqRes.data?.filter((r) => r.is_correct).length ?? 0;
      setStats({
        notes: notesRes.count ?? 0,
        studySets: studySetsRes.count ?? 0,
        flashcardsReviewed,
        tasksDone: tasksDoneRes.count ?? 0,
        mcqTotal,
        mcqCorrect,
        xp,
        streak: streak.current,
      });
      setLoadingStats(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const handleSave = async () => {
    if (!user) return;
    const fn = firstName.trim().slice(0, 80);
    const ln = lastName.trim().slice(0, 80);
    const combined = [fn, ln].filter(Boolean).join(" ").trim() || null;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        first_name: fn || null,
        last_name: ln || null,
        display_name: combined ?? profile?.display_name ?? null,
      })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast.error("Couldn't save profile");
      return;
    }
    await refreshProfile();
    toast.success("Profile updated");
  };

  const handleUpgrade = async (period: "monthly" | "yearly") => {
    setOpening(period);
    try {
      await openPremiumCheckout(period);
    } catch {
      toast.error("Couldn't open checkout");
    } finally {
      setOpening(null);
    }
  };

  const premiumActive = useMemo(() => {
    if (!profile) return false;
    return (
      !!profile.is_premium ||
      (!!profile.premium_until && new Date(profile.premium_until).getTime() > Date.now())
    );
  }, [profile]);
  const isLifetime = profile?.plan === "lifetime";
  const daysLeft = isLifetime ? null : daysBetween(profile?.premium_until);
  const renewsAt =
    !isLifetime && profile?.premium_until
      ? new Date(profile.premium_until).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;
  const planLabel = isLifetime
    ? "Lifetime"
    : profile?.plan === "yearly"
    ? "Yearly"
    : profile?.plan === "monthly"
    ? "Monthly"
    : "Premium";

  const display =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() ||
    profile?.display_name?.trim() ||
    user?.email ||
    "Account";
  const initial = (display[0] ?? "?").toUpperCase();
  const xpInfo = stats ? levelFromXp(stats.xp) : null;
  const accuracy = stats && stats.mcqTotal > 0 ? Math.round((stats.mcqCorrect / stats.mcqTotal) * 100) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt={display} /> : null}
              <AvatarFallback className="text-sm font-semibold">{initial}</AvatarFallback>
            </Avatar>
            <span className="flex-1 truncate">{display}</span>
          </DialogTitle>
          <DialogDescription className="truncate">{user?.email}</DialogDescription>
        </DialogHeader>

        {/* ---------- Name editor ---------- */}
        <section className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="first_name" className="text-xs">First name</Label>
              <Input
                id="first_name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ada"
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="last_name" className="text-xs">Last name</Label>
              <Input
                id="last_name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Lovelace"
                maxLength={80}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Save name
            </Button>
          </div>
        </section>

        <Separator />

        {/* ---------- Premium status ---------- */}
        <section
          className={cn(
            "rounded-xl border p-4 space-y-3",
            premiumActive
              ? "border-primary/30 bg-primary/5"
              : "border-border bg-muted/30",
          )}
        >
          <div className="flex items-center gap-2">
            <Crown className={cn("h-4 w-4", premiumActive ? "text-primary" : "text-muted-foreground")} />
            <span className="text-sm font-semibold">
              {premiumActive ? `Premium · ${planLabel}` : "Free plan"}
            </span>
            {premiumActive && !isLifetime && daysLeft !== null && (
              <Badge variant="secondary" className="ml-auto">
                {daysLeft} day{daysLeft === 1 ? "" : "s"} left
              </Badge>
            )}
            {isLifetime && (
              <Badge variant="secondary" className="ml-auto">
                Forever
              </Badge>
            )}
          </div>
          {premiumActive ? (
            isLifetime ? (
              <p className="text-xs text-muted-foreground">
                You have lifetime access to every Premium feature. No renewals,
                no expiry — enjoy ✨
              </p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  {renewsAt
                    ? `Your premium access is active until ${renewsAt}.`
                    : "Your premium access is active."}
                </p>
                {renewsAt && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-lg border border-border/60 bg-background/50 p-3 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span className="text-[10px] uppercase tracking-wide font-mono">
                          Ends on
                        </span>
                      </div>
                      <div className="text-sm font-semibold tabular-nums">{renewsAt}</div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-background/50 p-3 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Hourglass className="h-3.5 w-3.5" />
                        <span className="text-[10px] uppercase tracking-wide font-mono">
                          Time left
                        </span>
                      </div>
                      <div className="text-sm font-semibold tabular-nums">
                        {daysLeft !== null
                          ? `${daysLeft} day${daysLeft === 1 ? "" : "s"}`
                          : "—"}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Unlock unlimited AI summaries, flashcards, and more.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => handleUpgrade("monthly")}
                  disabled={opening !== null}
                >
                  {opening === "monthly" && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                  Upgrade · Monthly
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleUpgrade("yearly")}
                  disabled={opening !== null}
                >
                  {opening === "yearly" && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                  Upgrade · Yearly
                </Button>
              </div>
            </>
          )}
        </section>

        {/* ---------- Stats ---------- */}
        <section className="space-y-3">
          <h3 className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-mono font-medium">
            Your activity
          </h3>
          {loadingStats || !stats ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <StatTile icon={BookOpen} label="Notes" value={stats.notes} />
              <StatTile icon={Sparkles} label="Study sets" value={stats.studySets} />
              <StatTile icon={Zap} label="Flashcards" value={stats.flashcardsReviewed} />
              <StatTile icon={ListTodo} label="Tasks done" value={stats.tasksDone} />
              <StatTile
                icon={Target}
                label="Quiz accuracy"
                value={accuracy === null ? "—" : `${accuracy}%`}
                hint={stats.mcqTotal > 0 ? `${stats.mcqCorrect}/${stats.mcqTotal}` : undefined}
              />
              <StatTile
                icon={Trophy}
                label="Total XP"
                value={stats.xp}
                hint={xpInfo ? `Lv. ${xpInfo.level}` : undefined}
              />
              <StatTile icon={Flame} label="Current streak" value={`${stats.streak}d`} />
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof BookOpen;
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/40 p-3 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[10px] uppercase tracking-wide font-mono">{label}</span>
      </div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
    </div>
  );
}
