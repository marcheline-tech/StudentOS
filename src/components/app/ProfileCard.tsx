// Compact profile card pinned to the bottom of the sidebar. Shows the user's
// avatar, name, and a small premium / free status pill. Clicking opens the
// full Profile dialog.
import { useState } from "react";
import { Crown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { ProfileDialog } from "./ProfileDialog";

interface Props {
  /** Compact (icon-only) variant for collapsed sidebar / bottom dock. */
  compact?: boolean;
}

const daysBetween = (futureIso: string | null | undefined): number | null => {
  if (!futureIso) return null;
  const ms = new Date(futureIso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
};

export function ProfileCard({ compact = false }: Props) {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  const display =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() ||
    profile?.display_name?.trim() ||
    user.email ||
    "Account";
  const initial = (display[0] ?? "?").toUpperCase();
  const avatar = profile?.avatar_url ?? undefined;
  const premiumActive =
    !!profile?.is_premium ||
    (!!profile?.premium_until && new Date(profile.premium_until).getTime() > Date.now());
  const daysLeft = daysBetween(profile?.premium_until);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open profile (${display})`}
        title={compact ? display : undefined}
        className={cn(
          "group w-full flex items-center gap-2.5 rounded-xl border border-border/60 bg-card/40",
          "p-2 text-left transition-all hover:bg-accent/60 hover:border-border",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact && "justify-center p-1.5",
        )}
      >
        <Avatar className={cn("shrink-0", compact ? "h-8 w-8" : "h-9 w-9")}>
          {avatar ? <AvatarImage src={avatar} alt={display} /> : null}
          <AvatarFallback className="text-[11px] font-semibold">{initial}</AvatarFallback>
        </Avatar>
        {!compact && (
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{display}</div>
            <div className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
              {premiumActive ? (
                <>
                  <Crown className="h-3 w-3 text-primary" />
                  <span>
                    Premium
                    {daysLeft !== null && daysLeft > 0 ? ` · ${daysLeft}d left` : ""}
                  </span>
                </>
              ) : (
                <span>Free plan · view profile</span>
              )}
            </div>
          </div>
        )}
      </button>
      <ProfileDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
