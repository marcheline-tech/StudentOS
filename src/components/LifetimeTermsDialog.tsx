// Lifetime-specific terms / FAQ modal.
// Shown as a gate before launching the one-time Lifetime checkout so users
// understand the refund policy, what "Premium forever" means, and how
// upgrades/downgrades from existing plans are handled.

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Crown, ShieldCheck } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called when the user accepts and wants to proceed to checkout. */
  onConfirm: () => void;
  /** Optional: shown in the confirm button while checkout is launching. */
  launching?: boolean;
}

const FAQ_ITEMS = [
  {
    q: "What does “Premium forever” actually mean?",
    a: "One payment unlocks every current Premium feature on your account, with no recurring charges. As long as StudentOS is operating, your account stays Premium — across web and any future apps tied to the same login.",
  },
  {
    q: "Are future features included?",
    a: "Yes. Anything we ship as part of the standard Premium tier is included automatically. If we ever introduce a separate add-on (for example, a power-user pack billed independently), that would be opt-in and clearly priced — your Lifetime access to the core Premium tier is never reduced.",
  },
  {
    q: "What's the refund policy?",
    a: "Lifetime is covered by the same 7-day money-back guarantee as our other plans. If you're not happy within 7 days of purchase, email us and we'll refund you in full — no questions asked. After day 7 the purchase is final.",
  },
  {
    q: "I'm already on Monthly or Yearly. What happens?",
    a: "When your Lifetime payment is confirmed, your recurring subscription is cancelled automatically and will not renew. You keep Premium without interruption — Lifetime simply takes over from your existing plan.",
  },
  {
    q: "Can I downgrade later?",
    a: "Lifetime is a one-time purchase, so there's no recurring plan to downgrade. You can stop using Premium features anytime, but the purchase itself isn't reversed outside the 7-day window.",
  },
  {
    q: "Is tax included?",
    a: "Yes — the price you see is the price you pay. Sales tax and VAT (where applicable) are handled by our payment provider and included in the total at checkout.",
  },
  {
    q: "Can I transfer Lifetime to another account?",
    a: "Lifetime is tied to the account that purchased it and isn't transferable. Make sure you're signed in with the email you want to keep using before completing checkout.",
  },
];

export function LifetimeTermsDialog({
  open,
  onOpenChange,
  onConfirm,
  launching = false,
}: Props) {
  const [agreed, setAgreed] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setAgreed(false);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 grid place-items-center rounded-2xl bg-primary text-primary-foreground">
              <Crown className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-left">
              <p className="text-[10px] uppercase tracking-wider text-primary font-semibold">
                Lifetime — one-time purchase
              </p>
              <DialogTitle className="text-lg leading-tight">
                Before you buy Premium forever
              </DialogTitle>
            </div>
          </div>
          <DialogDescription className="pt-2 text-left">
            A quick read so there are no surprises. Lifetime is a single payment
            that unlocks Premium on your account permanently.
          </DialogDescription>
        </DialogHeader>

        {/* Highlights */}
        <div className="mt-2 grid gap-2 text-sm">
          <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-card/50 p-3">
            <ShieldCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
            <div>
              <p className="font-medium">7-day money-back guarantee</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                Full refund if you change your mind within 7 days. After that,
                the purchase is final.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-card/50 p-3">
            <Crown className="h-4 w-4 mt-0.5 text-primary shrink-0" />
            <div>
              <p className="font-medium">No more recurring charges</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                If you have an active Monthly or Yearly subscription, it's
                cancelled automatically once Lifetime is confirmed.
              </p>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <Accordion type="single" collapsible className="mt-4">
          {FAQ_ITEMS.map((item, i) => (
            <AccordionItem key={i} value={`q-${i}`}>
              <AccordionTrigger className="text-sm text-left">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        {/* Consent */}
        <label className="mt-4 flex items-start gap-2 cursor-pointer select-none">
          <Checkbox
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
            className="mt-0.5"
          />
          <span className="text-xs text-muted-foreground leading-relaxed">
            I understand Lifetime is a one-time purchase, that the 7-day
            money-back guarantee applies, and that any active subscription on
            my account will be cancelled when Lifetime activates.
          </span>
        </label>

        <DialogFooter className="mt-4 gap-2 sm:gap-2">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={launching}
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!agreed || launching}
            className="rounded-full"
          >
            {launching ? "Opening checkout…" : "Continue to checkout"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
