import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export const Pricing = () => (
  <section id="pricing" className="container py-24 md:py-32">
    <div className="text-center max-w-2xl mx-auto">
      <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
        Unlock your <span className="text-gradient">full potential.</span>
      </h2>
      <p className="mt-4 text-lg text-muted-foreground">Start free. Upgrade whenever you're ready.</p>
    </div>

    <div className="mt-14 grid md:grid-cols-2 gap-5 max-w-4xl mx-auto">
      <div className="glass rounded-2xl p-8">
        <div className="text-sm text-muted-foreground">Free</div>
        <div className="mt-2 text-4xl font-semibold tracking-tight">$0</div>
        <p className="mt-1 text-sm text-muted-foreground">Forever, for the essentials.</p>
        <ul className="mt-6 space-y-2.5 text-sm">
          {["3 AI summaries / day", "3 quizzes / day", "Basic notes hub", "Streaks & XP"].map((f) => (
            <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />{f}</li>
          ))}
        </ul>
        <Button asChild variant="outline" className="mt-7 w-full rounded-full">
          <Link to="/auth?mode=signup">Start free</Link>
        </Button>
      </div>

      <div className="rounded-2xl p-8 bg-gradient-to-br from-primary to-[hsl(265_80%_55%)] text-primary-foreground shadow-elevated relative overflow-hidden">
        <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_top_right,white,transparent_60%)]" />
        <div className="relative">
          <div className="text-sm opacity-80">Premium</div>
          <div className="mt-2 text-4xl font-semibold tracking-tight">$4<span className="text-lg opacity-70">/mo</span></div>
          <p className="mt-1 text-sm opacity-80">Study smarter, not harder.</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {["Unlimited AI summaries & quizzes","Advanced flashcards","Exam mode + predictor","Weakness insights","Faster AI, no watermark"].map((f) => (
              <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4" />{f}</li>
            ))}
          </ul>
          <Button asChild variant="secondary" className="mt-7 w-full rounded-full bg-white text-primary hover:bg-white/90">
            <Link to="/auth?mode=signup">Get Premium</Link>
          </Button>
        </div>
      </div>
    </div>
  </section>
);
