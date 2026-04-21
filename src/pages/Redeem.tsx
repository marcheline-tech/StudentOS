// Public one-click redeem URL: /redeem/:code
//
// Flow:
//  - Signed in: immediately attempts redemption (promo first, then referral)
//    and routes to /dashboard with a toast.
//  - Signed out: stashes the code in localStorage (same key the referral
//    pipeline already uses) and routes to /auth. After signup the
//    onboarding screen will pick it up and redeem it automatically.
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Loader2, Ticket } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useForceLightMode } from "@/hooks/useForceLightMode";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { redeemAnyCode } from "@/lib/promoCodes";
import { toast } from "sonner";

const PENDING_KEY = "pendingReferral"; // shared with src/lib/referrals.ts

const sanitize = (raw: string | undefined): string =>
  (raw ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);

const Redeem = () => {
  useForceLightMode();
  const { code } = useParams<{ code: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const ranRef = useRef(false);
  const [status, setStatus] = useState<"idle" | "redeeming" | "done" | "error">("idle");
  const [message, setMessage] = useState<string>("");

  const cleaned = sanitize(code);

  useEffect(() => {
    if (loading || ranRef.current) return;
    if (!cleaned) {
      setStatus("error");
      setMessage("That redemption link looks invalid.");
      return;
    }

    ranRef.current = true;

    // Not signed in → stash and bounce to auth. Onboarding will redeem on first session.
    if (!user) {
      try { localStorage.setItem(PENDING_KEY, cleaned); } catch { /* ignore */ }
      toast.message("Sign in to redeem your code", { description: cleaned });
      navigate(`/auth?redeem=${encodeURIComponent(cleaned)}`, { replace: true });
      return;
    }

    // Signed in → redeem immediately.
    setStatus("redeeming");
    void (async () => {
      const res = await redeemAnyCode(cleaned);
      if (res.ok) {
        toast.success(res.message);
        setStatus("done");
        setMessage(res.message);
        setTimeout(() => navigate("/dashboard", { replace: true }), 900);
      } else {
        toast.error(res.message);
        setStatus("error");
        setMessage(res.message);
      }
    })();
  }, [cleaned, loading, user, navigate]);

  if (!cleaned && !loading) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6 flex items-center justify-between">
        <Logo />
      </header>

      <section className="container grid place-items-center py-16 animate-fade-up">
        <Card className="glass w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 grid place-items-center">
              <Ticket className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Redeeming your code</h1>
              <p className="font-mono text-sm mt-1 text-muted-foreground">{cleaned || "—"}</p>
            </div>

            {(loading || status === "redeeming") && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {loading ? "Checking your account…" : "Applying premium…"}
              </div>
            )}

            {status === "done" && (
              <p className="text-sm text-primary">{message} Redirecting…</p>
            )}

            {status === "error" && (
              <>
                <p className="text-sm text-destructive">{message}</p>
                <div className="flex justify-center gap-2 pt-2">
                  <Button variant="outline" onClick={() => navigate("/dashboard")}>Go to dashboard</Button>
                  <Button onClick={() => { ranRef.current = false; setStatus("idle"); }}>
                    Try again
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

export default Redeem;
