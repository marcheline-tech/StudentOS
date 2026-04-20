import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { openPremiumCheckout } from "@/lib/paddle";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const FAQS = [
  {
    q: "Can I cancel anytime?",
    a: "Yes — you can cancel your Premium subscription at any time from your dashboard's Billing section. You'll keep Premium access until the end of your current billing period, and you won't be charged again.",
  },
  {
    q: "Do you offer refunds?",
    a: "Yes. If you're not happy with Premium, email us within 7 days of your purchase and we'll issue a full refund. See our refund policy for full details.",
  },
  {
    q: "Is there a student discount?",
    a: "StudentOS is already built — and priced — for students. At $4/month (or $36/year, ~25% off), Premium is intentionally affordable so anyone studying can unlock the full toolkit.",
  },
  {
    q: "What payment methods do you accept?",
    a: "Checkout is handled securely by Paddle. We accept all major credit and debit cards (Visa, Mastercard, American Express), Apple Pay, Google Pay, and PayPal in supported regions.",
  },
];

type Billing = "monthly" | "yearly";

const MONTHLY_PRICE = 4;
const YEARLY_PRICE = 36; // ~25% off vs $48 / yr

export const Pricing = () => {
  const [billing, setBilling] = useState<Billing>("monthly");
  const isYearly = billing === "yearly";

  const headlinePrice = isYearly ? YEARLY_PRICE : MONTHLY_PRICE;
  const headlineSuffix = isYearly ? "/yr" : "/mo";
  const subcopy = isYearly
    ? `Just $${(YEARLY_PRICE / 12).toFixed(2)}/mo, billed yearly.`
    : "For students who want to improve faster.";

  return (
    <section id="pricing" className="container py-24 md:py-32">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-foreground">
          Unlock your full potential.
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Go beyond basic studying with unlimited tools, smarter planning, and faster AI.
        </p>

        <div
          role="tablist"
          aria-label="Billing period"
          className="mt-8 inline-flex items-center rounded-full border border-border bg-card/60 p-1 backdrop-blur"
        >
          <BillingTab
            label="Monthly"
            active={billing === "monthly"}
            onClick={() => setBilling("monthly")}
          />
          <BillingTab
            label="Yearly"
            active={billing === "yearly"}
            onClick={() => setBilling("yearly")}
            badge="Save 25%"
          />
        </div>
      </div>

      <div className="mt-12 grid md:grid-cols-2 gap-5 max-w-4xl mx-auto">
        <div className="glass-translucent rounded-2xl p-8">
          <div className="text-sm text-muted-foreground">Free</div>
          <div className="mt-2 text-4xl font-semibold tracking-tight">$0</div>
          <p className="mt-1 text-sm text-muted-foreground">Get started with essential tools.</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {["3 summaries / day", "3 quizzes / day", "Limited study packs", "Basic AI tools"].map((f) => (
              <li key={f} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" />
                {f}
              </li>
            ))}
          </ul>
          <Button asChild variant="premium" className="mt-7 w-full rounded-full">
            <Link to="/auth?mode=signup">Start free</Link>
          </Button>
        </div>

        <div className="rounded-2xl p-8 bg-primary text-primary-foreground shadow-elevated relative overflow-hidden">
          <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary-foreground)),transparent_60%)]" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <div className="text-sm opacity-80">Premium</div>
              {isYearly && (
                <span className="text-[10px] uppercase tracking-wide rounded-full bg-white/20 px-2 py-0.5">
                  Best value
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <div className="text-4xl font-semibold tracking-tight">
                ${headlinePrice}
                <span className="text-lg opacity-70">{headlineSuffix}</span>
              </div>
              {isYearly && (
                <span className="text-sm line-through opacity-60">${MONTHLY_PRICE * 12}</span>
              )}
            </div>
            <p className="mt-1 text-sm opacity-80">{subcopy}</p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {[
                "Unlimited summaries & quizzes",
                "Flashcards & mind maps",
                "Exam mode (timed quizzes)",
                "Weakness analysis",
                "Exam predictor",
                "Faster AI responses",
                "No watermark on shared content",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  {f}
                </li>
              ))}
            </ul>
            <Button
              variant="secondary"
              className="mt-7 w-full rounded-full bg-white text-neutral-900 border border-neutral-200 hover:bg-white hover:text-neutral-900 ring-1 ring-transparent transition-all duration-200 hover:border-white hover:ring-white/40 hover:shadow-[0_0_0_4px_hsl(var(--primary-foreground)/0.12)]"
              onClick={() => void openPremiumCheckout(isYearly ? "yearly" : "monthly")}
            >
              Get Premium {isYearly ? "yearly" : "monthly"}
            </Button>
            <p className="mt-3 text-[11px] text-center opacity-75">
              Cancel anytime · Tax included
            </p>
          </div>
        </div>
      </div>

      <div className="mt-20 max-w-2xl mx-auto">
        <div className="text-center">
          <h3 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            Frequently asked questions
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Still curious? Email{" "}
            <a
              href="mailto:studentos.feedback@gmail.com"
              className="text-foreground underline underline-offset-4 hover:text-primary"
            >
              studentos.feedback@gmail.com
            </a>
            .
          </p>
        </div>

        <div className="mt-8 glass-translucent rounded-2xl px-5 sm:px-7">
          <Accordion type="single" collapsible className="w-full">
            {FAQS.map((item, i) => (
              <AccordionItem
                key={item.q}
                value={`faq-${i}`}
                className={i === FAQS.length - 1 ? "border-b-0" : ""}
              >
                <AccordionTrigger className="text-left text-base">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

const BillingTab = ({
  label,
  active,
  onClick,
  badge,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: string;
}) => (
  <button
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={`relative inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
      active
        ? "bg-primary text-primary-foreground shadow-soft"
        : "text-muted-foreground hover:text-foreground"
    }`}
  >
    {label}
    {badge && (
      <span
        className={`text-[10px] uppercase tracking-wide rounded-full px-1.5 py-0.5 ${
          active ? "bg-white/20" : "bg-primary/15 text-primary"
        }`}
      >
        {badge}
      </span>
    )}
  </button>
);
