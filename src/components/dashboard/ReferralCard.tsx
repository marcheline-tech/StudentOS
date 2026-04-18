import { useEffect, useState } from "react";
import { Copy, Crown, Gift, Loader2, Share2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  buildReferralLink,
  claimReferralCode,
  getMyReferralStats,
  type ReferralStats,
} from "@/lib/referrals";
import { WidgetHeader } from "./WidgetHeader";

const REASON_COPY: Record<string, string> = {
  empty_code: "Enter a code first.",
  invalid_code: "That code doesn't exist.",
  self_referral: "You can't redeem your own code.",
  already_referred: "You've already redeemed a code.",
  not_authenticated: "Please sign in first.",
  rpc_error: "Something went wrong. Try again.",
};

/**
 * Dashboard card showing the user's invite code, qualified count,
 * progress to next reward (1 free premium day per 3 qualified referrals),
 * and current premium expiry if any.
 */
export const ReferralCard = () => {
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [codeInput, setCodeInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const refreshStats = async () => {
    const s = await getMyReferralStats();
    setStats(s);
  };

  useEffect(() => {
    let cancelled = false;
    getMyReferralStats()
      .then((s) => { if (!cancelled) setStats(s); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const onRedeem = async () => {
    if (!codeInput.trim() || redeeming) return;
    setRedeeming(true);
    const result = await claimReferralCode(codeInput);
    setRedeeming(false);
    if (result.ok) {
      toast.success("Code redeemed! Finish onboarding to unlock the reward for your friend.");
      setCodeInput("");
      await refreshStats();
    } else {
      toast.error(REASON_COPY[result.reason ?? ""] ?? "Could not redeem code.");
    }
  };

  const link = stats?.code ? buildReferralLink(stats.code) : "";

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  const share = async () => {
    if (!link) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join me on StudentOS",
          text: "Study 3× faster with AI-powered notes, quizzes, and flashcards.",
          url: link,
        });
        return;
      } catch {
        // user cancelled — fall through to clipboard fallback
      }
    }
    copy(link, "Invite link");
  };

  if (loading) {
    return (
      <div className="glass rounded-2xl p-5 min-h-[220px] flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading invites…
      </div>
    );
  }

  if (!stats || !stats.ok || !stats.code) {
    return (
      <div className="glass rounded-2xl p-5 min-h-[220px] flex flex-col">
        <WidgetHeader icon={Gift} label="Invite friends" accent="lavender" />
        <p className="mt-4 text-xs text-muted-foreground">
          Your invite code will appear here shortly.
        </p>
      </div>
    );
  }

  const qualified = stats.qualified;
  const towardNext = qualified % 3;
  const progressPct = Math.round((towardNext / 3) * 100);
  const premiumActive =
    stats.premium_until && new Date(stats.premium_until).getTime() > Date.now();

  return (
    <div className="glass rounded-2xl p-5 min-h-[220px] flex flex-col">
      <WidgetHeader
        accent="lavender"
        icon={Gift}
        label="Invite friends"
        right={
          premiumActive ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-foreground">
              <Crown className="h-3 w-3" /> Until{" "}
              {new Date(stats.premium_until!).toLocaleDateString()}
            </span>
          ) : undefined
        }
      />

      <p className="mt-4 text-xs text-muted-foreground">
        Get <strong className="text-foreground">1 free day of Premium</strong> for every
        3 friends who sign up and finish setup.
      </p>

      {/* Code + link */}
      <div className="mt-4 space-y-2">
        <button
          onClick={() => copy(stats.code!, "Code")}
          className="w-full flex items-center justify-between rounded-xl border border-border bg-card/60 px-3 py-2.5 text-left hover:bg-card transition"
        >
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">Your code</div>
            <div className="font-mono text-base font-semibold tracking-wider">{stats.code}</div>
          </div>
          <Copy className="h-4 w-4 text-muted-foreground" />
        </button>

        <Button onClick={share} variant="premium" className="w-full rounded-full" size="sm">
          <Share2 className="h-3.5 w-3.5 mr-1.5" /> Share invite link
        </Button>
      </div>

      {/* Redeem a friend's code */}
      <div className="mt-4 rounded-xl border border-border bg-card/40 p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
          <Ticket className="h-3 w-3" /> Have a code?
        </div>
        <div className="mt-2 flex gap-2">
          <Input
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === "Enter") onRedeem(); }}
            placeholder="Enter code"
            maxLength={16}
            disabled={redeeming}
            className="h-9 font-mono tracking-wider uppercase placeholder:normal-case placeholder:tracking-normal"
          />
          <Button
            onClick={onRedeem}
            disabled={redeeming || !codeInput.trim()}
            size="sm"
            className="h-9 rounded-md"
          >
            {redeeming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Redeem"}
          </Button>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em]">
          <span className="text-muted-foreground">Next free day</span>
          <span className="font-medium tabular-nums">{towardNext}/3</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full bg-foreground transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <Stat label="Qualified" value={qualified} />
          <Stat label="Pending" value={stats.pending} />
        </div>
      </div>
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-lg bg-secondary/40 border border-border py-2">
    <div className="text-lg font-semibold tracking-tight tabular-nums">{value}</div>
    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
  </div>
);
