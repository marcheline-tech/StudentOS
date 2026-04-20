import { useState } from "react";
import { Check, X, Sparkles, Zap, Target, TrendingUp } from "lucide-react";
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

const FREE_FEATURES = [
  "3 summaries / day",
  "3 quizzes / day",
  "Basic study plans",
  "Basic AI explanations",
  "Limited study pack usage",
  "Basic task & calendar",
];

const PREMIUM_FEATURES = [
  "Unlimited summaries & quizzes",
  "Full AI Study Plan (smart + adaptive)",
  "Flashcards, mind maps & advanced outputs",
  "Faster, more detailed AI responses",
  "Weakness analysis + insights",
  "Exam predictor",
  "Full calendar + task sync",
  "No watermark on shared content",
];

const COMPARISON: Array<{
  feature: string;
  free: string | boolean;
  premium: string | boolean;
}> = [
  { feature: "Daily usage", free: "Limited", premium: "Unlimited" },
  { feature: "Study plans", free: "Basic", premium: "Smart + adaptive" },
  { feature: "AI speed", free: "Normal", premium: "Faster" },
  { feature: "Outputs", free: "Basic", premium: "Advanced" },
  { feature: "Weakness insights", free: false, premium: true },
  { feature: "Exam predictor", free: false, premium: true },
  { feature: "Flashcards & mind maps", free: false, premium: true },
  { feature: "Watermark on shared content", free: true, premium: false },
];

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
      {/* HERO */}
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/40 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
          <Sparkles className="h-3 w-3" />
          Pricing
        </div>
        <h1 className="mt-4 text-4xl md:text-6xl font-semibold tracking-tight text-foreground">
          Simple pricing. <span className="text-muted-foreground">Real results.</span>
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Start free. Upgrade when you're ready to study smarter.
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

      {/* PRICING CARDS */}
      <div className="mt-12 grid md:grid-cols-12 gap-5 max-w-5xl mx-auto items-stretch">
        {/* FREE */}
        <div className="md:col-span-5 glass-translucent rounded-2xl p-8 flex flex-col">
          <div className="text-sm text-muted-foreground">Free</div>
          <div className="mt-2 text-4xl font-semibold tracking-tight">$0</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything you need to get started.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm flex-1">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-7 w-full rounded-full">
            <Link to="/auth?mode=signup">Start Free</Link>
          </Button>
        </div>

        {/* PREMIUM (highlighted, slightly larger) */}
        <div className="md:col-span-7 relative">
          {/* glow */}
          <div
            aria-hidden
            className="absolute -inset-px rounded-[1.05rem] bg-gradient-to-br from-primary/40 via-primary/10 to-transparent blur-xl opacity-60"
          />
          <div className="relative rounded-2xl p-8 md:p-10 bg-primary text-primary-foreground shadow-elevated overflow-hidden h-full flex flex-col">
            <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary-foreground)),transparent_60%)]" />
            <div className="relative flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm opacity-80">Premium</div>
                <span className="text-[10px] uppercase tracking-wide font-semibold rounded-full bg-white/20 px-2.5 py-1">
                  ★ Most Popular
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <div className="text-5xl font-semibold tracking-tight">
                  ${headlinePrice}
                  <span className="text-lg opacity-70">{headlineSuffix}</span>
                </div>
                {isYearly && (
                  <span className="text-sm line-through opacity-60">${MONTHLY_PRICE * 12}</span>
                )}
              </div>
              <p className="mt-1 text-sm opacity-80">{subcopy}</p>
              <ul className="mt-6 space-y-2.5 text-sm flex-1">
                {PREMIUM_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                variant="secondary"
                className="mt-7 w-full rounded-full bg-white text-neutral-900 border border-neutral-200 hover:bg-white hover:text-neutral-900 ring-1 ring-transparent transition-all duration-200 hover:border-white hover:ring-white/40 hover:shadow-[0_0_0_4px_hsl(var(--primary-foreground)/0.12)]"
                onClick={() => void openPremiumCheckout(isYearly ? "yearly" : "monthly")}
              >
                Upgrade to Premium
              </Button>
              <p className="mt-3 text-[11px] text-center opacity-75">
                Cancel anytime · Tax included
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* COMPARISON TABLE */}
      <div className="mt-24 max-w-4xl mx-auto">
        <div className="text-center">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
            Compare plans
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Everything side-by-side, so the choice is easy.
          </p>
        </div>

        <div className="mt-8 glass-translucent rounded-2xl overflow-hidden">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] text-sm">
            {/* header row */}
            <div className="px-5 py-4 text-xs uppercase tracking-wide text-muted-foreground font-medium">
              Feature
            </div>
            <div className="px-5 py-4 text-xs uppercase tracking-wide text-muted-foreground font-medium text-center border-l border-border/50">
              Free
            </div>
            <div className="px-5 py-4 text-xs uppercase tracking-wide font-semibold text-center border-l border-border/50 bg-primary/5">
              Premium
            </div>

            {COMPARISON.map((row, i) => (
              <div key={row.feature} className="contents">
                <div
                  className={`px-5 py-4 text-foreground border-t border-border/50 ${
                    i === 0 ? "" : ""
                  }`}
                >
                  {row.feature}
                </div>
                <div className="px-5 py-4 text-center text-muted-foreground border-t border-l border-border/50">
                  <CompCell value={row.free} />
                </div>
                <div className="px-5 py-4 text-center border-t border-l border-border/50 bg-primary/5">
                  <CompCell value={row.premium} highlight />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* VALUE SECTION */}
      <div className="mt-24 max-w-4xl mx-auto">
        <div className="text-center">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
            Why go Premium?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Better grades. Less stress. Faster studying.
          </p>
        </div>

        <div className="mt-8 grid md:grid-cols-3 gap-4">
          <ValueCard
            icon={<Zap className="h-5 w-5" />}
            title="Study faster"
            body="Unlimited summaries, quizzes, and instant AI answers — no daily caps."
          />
          <ValueCard
            icon={<Target className="h-5 w-5" />}
            title="Know what to focus on"
            body="Weakness analysis and exam predictor show exactly what to study next."
          />
          <ValueCard
            icon={<TrendingUp className="h-5 w-5" />}
            title="Improve consistently"
            body="Smart, adaptive study plans that adjust as you learn."
          />
        </div>
      </div>

      {/* FINAL CTA */}
      <div className="mt-24 max-w-3xl mx-auto">
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/40 backdrop-blur-xl p-10 md:p-14 text-center">
          <div
            aria-hidden
            className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.25),transparent_60%)]"
          />
          <div className="relative">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
              Start free. Upgrade when you're ready.
            </h2>
            <p className="mt-3 text-muted-foreground">
              Join thousands of students learning faster with StudentOS.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                onClick={() => void openPremiumCheckout(isYearly ? "yearly" : "monthly")}
                className="rounded-full px-6"
              >
                Upgrade to Premium
              </Button>
              <Button asChild variant="outline" className="rounded-full px-6">
                <Link to="/auth?mode=signup">Start Free</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="mt-24 max-w-2xl mx-auto">
        <div className="text-center">
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            Frequently asked questions
          </h2>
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

const CompCell = ({
  value,
  highlight = false,
}: {
  value: string | boolean;
  highlight?: boolean;
}) => {
  if (typeof value === "boolean") {
    return value ? (
      <Check
        className={`h-4 w-4 mx-auto ${highlight ? "text-primary" : "text-muted-foreground"}`}
      />
    ) : (
      <X className="h-4 w-4 mx-auto text-muted-foreground/40" />
    );
  }
  return (
    <span className={highlight ? "text-foreground font-medium" : "text-muted-foreground"}>
      {value}
    </span>
  );
};

const ValueCard = ({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) => (
  <div className="glass-translucent rounded-2xl p-6">
    <div className="inline-flex items-center justify-center h-9 w-9 rounded-full bg-primary/10 text-primary">
      {icon}
    </div>
    <div className="mt-4 text-base font-semibold text-foreground">{title}</div>
    <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{body}</p>
  </div>
);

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
