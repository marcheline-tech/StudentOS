import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { AuroraBackdrop } from "@/components/landing/AuroraBackdrop";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useForceLightMode } from "@/hooks/useForceLightMode";
import { toast } from "sonner";
import { Gift, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { capturePendingReferralFromUrl, getPendingReferral } from "@/lib/referrals";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(6, "At least 6 characters").max(128),
});

const Auth = () => {
  useForceLightMode();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [refCode, setRefCode] = useState<string | null>(null);
  const navigate = useNavigate();
  const { session } = useAuth();

  // Capture ?ref= as soon as the page loads so it survives OAuth round-trips.
  useEffect(() => {
    capturePendingReferralFromUrl();
    setRefCode(getPendingReferral());
  }, []);

  useEffect(() => {
    if (session) navigate("/dashboard", { replace: true });
  }, [session, navigate]);

  useEffect(() => {
    const error = params.get("error");
    const description = params.get("error_description") ?? "";
    const denied = error === "access_denied" || /denied|cancel/i.test(description);

    if (!error || !denied) return;

    toast.error("Google sign-in wasn't completed", {
      description: "No worries — choose Continue with Google again and allow the requested permissions to finish signing in.",
    });
    navigate("/auth", { replace: true });
  }, [params, navigate]);

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        toast.success("Welcome! Check your email if confirmation is required.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;
        toast.success("Signed in.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/dashboard`,
        extraParams: {
          prompt: "consent select_account",
        },
      });
      if (result.error) throw result.error;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed";
      const canceled = /access_denied|denied|cancel/i.test(msg);
      toast.error(canceled ? "Google sign-in wasn't completed" : msg, {
        description: canceled
          ? "Try again and choose Allow on the Google permissions screen to continue."
          : "Please try Continue with Google again in a moment.",
      });
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen hero-bg flex flex-col">
      <AuroraBackdrop />
      <div className="container pt-6 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
        </div>
      </div>
      <div className="flex-1 grid place-items-center px-4 py-10">
        <div className="w-full max-w-md glass-strong rounded-3xl p-8 animate-fade-up">
          <h1 className="text-2xl font-semibold tracking-tight text-center">
            {mode === "signup" ? t("auth.signupTitle") : t("auth.signinTitle")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground text-center">
            {mode === "signup" ? t("auth.signupSubtitle") : t("auth.signinSubtitle")}
          </p>

          {refCode && mode === "signup" && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs text-primary">
              <Gift className="h-3.5 w-3.5" />
              {t("auth.invitedWith")} <span className="font-mono font-semibold">{refCode}</span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="mt-7 w-full rounded-full h-11"
            onClick={handleGoogle}
            disabled={loading}
          >
            <GoogleIcon /> {t("auth.google")}
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" />{t("auth.or")}<div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmail} className="space-y-3">
            <div>
              <Label htmlFor="email" className="text-xs text-muted-foreground">{t("auth.email")}</Label>
              <Input id="email" type="email" variant="glow" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-11 rounded-xl" placeholder="you@school.edu" />
            </div>
            <div>
              <Label htmlFor="password" className="text-xs text-muted-foreground">{t("auth.password")}</Label>
              <Input id="password" type="password" variant="glow" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 h-11 rounded-xl" placeholder="••••••••" />
            </div>
            <Button type="submit" variant="premium" className="w-full h-11 rounded-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "signup" ? t("auth.create") : t("auth.signIn")}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signup" ? t("auth.haveAccount") + " " : t("auth.noAccount") + " "}
            <button
              className="text-primary hover:underline font-medium"
              onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
            >
              {mode === "signup" ? t("auth.signIn") : t("auth.createOne")}
            </button>
          </p>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">{t("auth.backHome")}</Link>
          </p>
        </div>
      </div>
    </main>
  );
};

const GoogleIcon = () => (
  <svg className="h-4 w-4 mr-2" viewBox="0 0 48 48" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.3 29.1 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.3-.4-3.5z"/>
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16.2 19 13 24 13c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.8 29.1 5 24 5 16.3 5 9.7 9.4 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 43c5 0 9.5-1.7 13-4.6l-6-5.1c-1.9 1.4-4.3 2.2-7 2.2-5.3 0-9.7-3.1-11.3-7.5l-6.5 5C9.6 38.6 16.2 43 24 43z"/>
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.4l6 5.1C40.8 35.6 44 30.3 44 24c0-1.2-.1-2.3-.4-3.5z"/>
  </svg>
);

export default Auth;
