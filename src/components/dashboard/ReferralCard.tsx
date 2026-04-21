import { useEffect, useState } from "react";
import { Copy, Crown, Gift, Loader2, Share2, Ticket } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  buildReferralLink,
  getMyReferralStats,
  type ReferralStats,
} from "@/lib/referrals";
import { WidgetHeader } from "./WidgetHeader";
import { RedeemCodeDialog } from "@/components/RedeemCodeDialog";

export const ReferralCard = () => {
  const { t } = useTranslation();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getMyReferralStats()
      .then((s) => { if (!cancelled) setStats(s); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const link = stats?.code ? buildReferralLink(stats.code) : "";

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error(t("widgets.referral.copyError"));
    }
  };

  const share = async () => {
    if (!link) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t("widgets.referral.shareTitle"),
          text: t("widgets.referral.shareText"),
          url: link,
        });
        return;
      } catch {
        // user cancelled — fall through
      }
    }
    copy(link, t("widgets.referral.linkCopied"));
  };

  if (loading) {
    return (
      <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> {t("widgets.referral.loading")}
      </div>
    );
  }

  if (!stats || !stats.ok || !stats.code) {
    return (
      <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
        <WidgetHeader icon={Gift} label={t("widgets.referral.label")} />
        <p className="mt-4 text-xs text-muted-foreground">
          {t("widgets.referral.soon")}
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
    <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={Gift}
        label={t("widgets.referral.label")}
        right={
          premiumActive ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-foreground">
              <Crown className="h-3 w-3" /> {t("widgets.referral.until", { date: new Date(stats.premium_until!).toLocaleDateString() })}
            </span>
          ) : undefined
        }
      />

      <p className="mt-4 text-xs text-muted-foreground">
        <Trans i18nKey="widgets.referral.intro">
          Get <strong className="text-foreground">1 free day of Premium</strong> for every 3 friends who sign up and finish setup.
        </Trans>
      </p>

      <div className="mt-4 space-y-2">
        <button
          onClick={() => copy(stats.code!, t("widgets.referral.codeCopied"))}
          className="w-full flex items-center justify-between rounded-xl border border-border bg-card/60 px-3 py-2.5 text-left hover:bg-card transition"
        >
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">{t("widgets.referral.yourCode")}</div>
            <div className="font-mono text-base font-semibold tracking-wider">{stats.code}</div>
          </div>
          <Copy className="h-4 w-4 text-muted-foreground" />
        </button>

        <Button onClick={share} variant="premium" className="w-full rounded-full" size="sm">
          <Share2 className="h-3.5 w-3.5 mr-1.5" /> {t("widgets.referral.shareLink")}
        </Button>

        <RedeemCodeDialog
          trigger={
            <Button variant="outline" className="w-full rounded-full" size="sm">
              <Ticket className="h-3.5 w-3.5 mr-1.5" /> {t("widgets.referral.redeemCode")}
            </Button>
          }
        />
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em]">
          <span className="text-muted-foreground">{t("widgets.referral.nextFreeDay")}</span>
          <span className="font-medium tabular-nums">{towardNext}/3</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full bg-foreground transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <Stat label={t("widgets.referral.qualified")} value={qualified} />
          <Stat label={t("widgets.referral.pending")} value={stats.pending} />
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
