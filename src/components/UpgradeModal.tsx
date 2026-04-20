// Reusable upgrade prompt shown when a free-tier limit is hit or a premium
// feature is locked. Dispatched globally via window.dispatchEvent("studentos:upgrade").
import { useEffect, useState } from "react";
import { Crown, Sparkles, Zap, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { openPremiumCheckout } from "@/lib/paddle";

export type UpgradeReason = {
  feature?: string;
  limit?: number;
  used?: number;
  message?: string;
};

const EVENT = "studentos:upgrade";

export function showUpgradePrompt(reason: UpgradeReason = {}) {
  window.dispatchEvent(new CustomEvent<UpgradeReason>(EVENT, { detail: reason }));
}

const PERKS = [
  { icon: Zap, label: "Unlimited summaries, quizzes & solver" },
  { icon: Sparkles, label: "Exam predictor & weakness insights" },
  { icon: Crown, label: "No watermarks on shared results" },
];

export function UpgradeModal() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<UpgradeReason>({});

  useEffect(() => {
    const onShow = (e: Event) => {
      const detail = (e as CustomEvent<UpgradeReason>).detail ?? {};
      setReason(detail);
      setOpen(true);
    };
    window.addEventListener(EVENT, onShow);
    return () => window.removeEventListener(EVENT, onShow);
  }, []);

  const headline = reason.feature
    ? `You've hit today's free ${reason.feature} limit`
    : "Unlock your full study potential";
  const sub =
    reason.message ??
    (reason.feature && reason.limit
      ? `Free plan includes ${reason.limit} ${reason.feature} per day. Upgrade to keep going.`
      : "Study smarter, not harder. Upgrade to remove limits and unlock premium tools.");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 glass">
        <div className="relative bg-gradient-to-br from-foreground/10 via-transparent to-foreground/5 p-6 pt-8">
          <button
            onClick={() => setOpen(false)}
            className="absolute right-3 top-3 h-8 w-8 grid place-items-center rounded-full hover:bg-secondary text-muted-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3">
            <span className="h-11 w-11 grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glass">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-primary font-semibold">
                StudentOS Premium
              </p>
              <h2 className="text-lg font-semibold tracking-tight leading-snug">{headline}</h2>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">{sub}</p>

          <ul className="mt-5 space-y-2.5">
            {PERKS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 text-sm">
                <span className="h-7 w-7 grid place-items-center rounded-lg bg-primary-soft text-primary shrink-0">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center gap-2">
            <Button
              className="rounded-full shadow-soft flex-1"
              onClick={() => {
                setOpen(false);
                void openPremiumCheckout();
              }}
            >
              <Crown className="h-4 w-4 mr-1.5" />
              Upgrade — $4/mo
            </Button>
            <Button variant="ghost" className="rounded-full" onClick={() => setOpen(false)}>
              Maybe later
            </Button>
          </div>

          <p className="mt-3 text-[11px] text-center text-muted-foreground">
            Cancel anytime · 7-day refund
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
