import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, School, Loader2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { qualifyMyReferral } from "@/lib/referrals";
import { redeemAnyCode } from "@/lib/promoCodes";
import { toast } from "sonner";

type Choice = "high_school" | "college";

const Onboarding = () => {
  const { user, refreshProfile } = useAuth();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [saving, setSaving] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const navigate = useNavigate();

  const submit = async () => {
    if (!choice || !user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ user_type: choice, onboarded: true })
      .eq("user_id", user.id);
    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }
    // Promote any pending referral row to "qualified" — fire-and-forget.
    void qualifyMyReferral();

    // If the user typed a code into the field, try to redeem it.
    if (promoCode.trim()) {
      const res = await redeemAnyCode(promoCode);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    }

    await refreshProfile();
    setSaving(false);
    toast.success("You're all set ✨");
    navigate("/dashboard", { replace: true });
  };

  return (
    <main className="min-h-screen hero-bg flex flex-col">
      <div className="container pt-6 flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="flex-1 grid place-items-center px-4 py-10">
        <div className="w-full max-w-2xl text-center animate-fade-up">
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight">
            Quick question — <span className="text-foreground">where are you studying?</span>
          </h1>
          <p className="mt-3 text-muted-foreground">
            We'll tune AI explanations to your level.
          </p>

          <div className="mt-10 grid sm:grid-cols-2 gap-4">
            <Card
              icon={<School className="h-6 w-6" />}
              title="High School"
              desc="Clearer, simpler explanations."
              active={choice === "high_school"}
              onClick={() => setChoice("high_school")}
            />
            <Card
              icon={<GraduationCap className="h-6 w-6" />}
              title="College"
              desc="Deeper, more detailed answers."
              active={choice === "college"}
              onClick={() => setChoice("college")}
            />
          </div>

          <div className="mt-8 max-w-sm mx-auto text-left">
            <label htmlFor="ob-code" className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
              <Ticket className="h-3.5 w-3.5" /> Have a referral or promo code? (optional)
            </label>
            <Input
              id="ob-code"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="e.g. STUDY30"
              maxLength={32}
              className="mt-2"
            />
          </div>

          <Button
            size="lg"
            variant="premium"
            className="mt-8 rounded-full px-8"
            disabled={!choice || saving}
            onClick={submit}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue →"}
          </Button>
        </div>
      </div>
    </main>
  );
};

const Card = ({ icon, title, desc, active, onClick }: { icon: React.ReactNode; title: string; desc: string; active: boolean; onClick: () => void; }) => (
  <button
    onClick={onClick}
    className={`text-left glass rounded-2xl p-7 transition hover:-translate-y-0.5 ${active ? "ring-2 ring-foreground/40 shadow-[0_0_0_4px_hsl(var(--foreground)/0.06)]" : "hover:ring-1 hover:ring-foreground/15"}`}
  >
    <div className={`h-11 w-11 rounded-xl grid place-items-center ${active ? "bg-foreground text-background" : "bg-secondary text-foreground"}`}>
      {icon}
    </div>
    <div className="mt-5 text-lg font-semibold tracking-tight">{title}</div>
    <div className="mt-1 text-sm text-muted-foreground">{desc}</div>
  </button>
);

export default Onboarding;
