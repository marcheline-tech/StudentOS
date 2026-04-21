import { useState } from "react";
import { Check, Sparkles, Zap, Target, TrendingUp, ShieldCheck, Lock as LockIcon, Infinity as InfinityIcon, Crown, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { openPremiumCheckout } from "@/lib/paddle";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HeadingVeil } from "./HeadingVeil";
import { LifetimeTermsDialog } from "@/components/LifetimeTermsDialog";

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

type Billing = "monthly" | "yearly" | "lifetime";

const MONTHLY_PRICE = 4;
const YEARLY_PRICE = 39;
const LIFETIME_PRICE = 75;

const FREE_FEATURES = [
  "Powered by Gemini 2.5 Flash",
  "3 summaries / day",
  "3 quizzes / day",
  "Basic study plans",
  "Basic AI explanations",
  "Limited study pack usage",
  "Basic task & calendar",
];

const PREMIUM_FEATURES = [
  "Powered by GPT-5 (with reasoning) for the Solver",
  "Gemini 2.5 Flash for everything else — no daily caps",
  "Unlimited summaries & quizzes",
  "Full AI Study Plan (smart + adaptive)",
  "Flashcards, mind maps & advanced outputs",
  "Faster, more detailed AI responses",
  "Weakness analysis + insights",
  "Exam predictor",
  "Full calendar + task sync",
  "No watermark on shared content",
];

export const Pricing = () => {
  const [billing, setBilling] = useState<Billing>("monthly");
  const [lifetimeTermsOpen, setLifetimeTermsOpen] = useState(false);
  const isYearly = billing === "yearly";
  const isLifetime = billing === "lifetime";

  const handleUpgradeClick = () => {
    if (isLifetime) {
      setLifetimeTermsOpen(true);
      return;
    }
    void openPremiumCheckout(isYearly ? "yearly" : "monthly");
  };

  const confirmLifetimeCheckout = () => {
    setLifetimeTermsOpen(false);
    void openPremiumCheckout("lifetime");
  };

  const headlinePrice = isLifetime
    ? LIFETIME_PRICE
    : isYearly
      ? YEARLY_PRICE
      : MONTHLY_PRICE;
  const headlineSuffix = isLifetime ? " once" : isYearly ? "/yr" : "/mo";
  const subcopy = isLifetime
    ? "One payment. Premium forever — no renewals, ever."
    : isYearly
      ? `Just $${(YEARLY_PRICE / 12).toFixed(2)}/mo, billed yearly.`
      : "For students who want to improve faster.";

  return (
    <>
    <section id="pricing" className="container py-24 md:py-32">
      {/* HERO */}
      <div className="relative text-center max-w-2xl mx-auto">
        <HeadingVeil height={320} topOffset={-30} />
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
            badge="Save 19%"
          />
          <BillingTab
            label="Lifetime"
            active={billing === "lifetime"}
            onClick={() => setBilling("lifetime")}
            badge="Best value"
          />
        </div>
      </div>

      {/* PRICING CARDS */}
      <div className="mt-12 grid md:grid-cols-12 gap-5 max-w-5xl mx-auto items-stretch">
        {/* FREE — intentionally quieter so Premium reads as the default */}
        <div className="md:col-span-5 rounded-2xl p-6 flex flex-col border border-border/40 bg-card/20 backdrop-blur-sm text-muted-foreground">
          <div className="text-xs uppercase tracking-wide">Free</div>
          <div className="mt-2 text-3xl font-medium tracking-tight text-foreground/70">$0</div>
          <p className="mt-1 text-xs">
            Everything you need to get started.
          </p>
          <ul className="mt-5 space-y-2 text-xs flex-1">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-muted-foreground/60 mt-0.5 shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="mt-6 w-full rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40"
          >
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
                {isLifetime && (
                  <span className="text-sm opacity-70">one-time</span>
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
                onClick={handleUpgradeClick}
              >
                Upgrade to Premium
              </Button>
              <Link
                to="/refund"
                className="mt-3 inline-flex items-center justify-center gap-1.5 self-center rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1 text-[11px] font-medium hover:bg-white/15 transition-colors"
              >
                <ShieldCheck className="h-3 w-3" />
                7-day money-back guarantee
              </Link>
              <p className="mt-3 text-[11px] text-center opacity-75">
                Cancel anytime · Tax included
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[10px] opacity-70">
                <span className="inline-flex items-center gap-1">
                  <LockIcon className="h-2.5 w-2.5" />
                  Secured by Paddle
                </span>
                <span aria-hidden className="opacity-60">·</span>
                <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
                  <PayBadge>VISA</PayBadge>
                  <PayBadge>MC</PayBadge>
                  <PayBadge>AMEX</PayBadge>
                  <PayBadge> Pay</PayBadge>
                  <PayBadge>G Pay</PayBadge>
                  <PayBadge>PayPal</PayBadge>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI USAGE LIMITS COMPARISON */}
      <div className="mt-20 max-w-5xl mx-auto">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/40 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <Cpu className="h-3 w-3" />
            AI usage at a glance
          </div>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
            Free vs Premium AI limits
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Exact daily caps and the AI models powering each plan.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-border/60 bg-card/40 backdrop-blur-sm">
          <div className="grid grid-cols-4 gap-px bg-border/40 text-sm">
            {/* Header row */}
            <LimitsHeader>Feature</LimitsHeader>
            <LimitsHeader>Free</LimitsHeader>
            <LimitsHeader highlight>Premium</LimitsHeader>
            <LimitsHeader lifetime>
              <Crown className="h-3 w-3 mr-1 inline-block" /> Lifetime
            </LimitsHeader>

            {/* Rows */}
            <LimitsCell label>AI model · Solver</LimitsCell>
            <LimitsCell muted>Gemini 2.5 Flash</LimitsCell>
            <LimitsCell highlight>GPT-5 (reasoning)</LimitsCell>
            <LimitsCell lifetime>GPT-5 (reasoning)</LimitsCell>

            <LimitsCell label>AI model · everything else</LimitsCell>
            <LimitsCell muted>Gemini 2.5 Flash</LimitsCell>
            <LimitsCell highlight>Gemini 2.5 Flash</LimitsCell>
            <LimitsCell lifetime>Gemini 2.5 Flash</LimitsCell>

            <LimitsCell label>Note summaries</LimitsCell>
            <LimitsCell muted>3 / day</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Quizzes & flashcards</LimitsCell>
            <LimitsCell muted>3 / day each</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Mind maps & study tables</LimitsCell>
            <LimitsCell muted>2 / day each</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Solver answers</LimitsCell>
            <LimitsCell muted>3 / day</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Link / video imports</LimitsCell>
            <LimitsCell muted>3 / day</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Active study plans</LimitsCell>
            <LimitsCell muted>1</LimitsCell>
            <LimitsCell highlight unlimited />
            <LimitsCell lifetime unlimited />

            <LimitsCell label>Exam predictor & weak spots</LimitsCell>
            <LimitsCell muted>—</LimitsCell>
            <LimitsCell highlight>Included</LimitsCell>
            <LimitsCell lifetime>Included</LimitsCell>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Lifetime plans are granted only via promo codes — same access as Premium, no renewals, ever.
        </p>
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
                onClick={handleUpgradeClick}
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
    <LifetimeTermsDialog
      open={lifetimeTermsOpen}
      onOpenChange={setLifetimeTermsOpen}
      onConfirm={confirmLifetimeCheckout}
    />
    </>
  );
};

const PayBadge = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center justify-center rounded-[3px] bg-white/15 ring-1 ring-white/20 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide leading-none">
    {children}
  </span>
);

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

const LimitsHeader = ({
  children,
  highlight,
  lifetime,
}: {
  children: React.ReactNode;
  highlight?: boolean;
  lifetime?: boolean;
}) => (
  <div
    className={`px-4 py-3 text-[11px] font-mono uppercase tracking-[0.14em] ${
      highlight
        ? "bg-primary/10 text-primary"
        : lifetime
        ? "bg-foreground/5 text-foreground"
        : "bg-card/60 text-muted-foreground"
    }`}
  >
    {children}
  </div>
);

const LimitsCell = ({
  children,
  label,
  muted,
  highlight,
  lifetime,
  unlimited,
}: {
  children?: React.ReactNode;
  label?: boolean;
  muted?: boolean;
  highlight?: boolean;
  lifetime?: boolean;
  unlimited?: boolean;
}) => {
  const base = "px-4 py-3 text-sm flex items-center";
  const tone = label
    ? "bg-card/40 text-foreground font-medium"
    : highlight
    ? "bg-primary/5 text-foreground"
    : lifetime
    ? "bg-foreground/[0.04] text-foreground"
    : muted
    ? "bg-card/30 text-muted-foreground"
    : "bg-card/30 text-foreground";
  return (
    <div className={`${base} ${tone}`}>
      {unlimited ? (
        <span className="inline-flex items-center gap-1.5 font-medium">
          <InfinityIcon className="h-3.5 w-3.5" />
          Unlimited
        </span>
      ) : (
        children
      )}
    </div>
  );
};
