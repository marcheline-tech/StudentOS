// Lightweight modal shown when an unauthenticated user tries to start checkout.
// Listens for the "studentos:auth-required" event dispatched from openPremiumCheckout
// and gives the user the choice to sign in / sign up before being sent to /auth.
import { useEffect, useState } from "react";
import { LogIn, UserPlus, X, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const EVENT = "studentos:auth-required";

type Detail = {
  plan?: "monthly" | "yearly";
  next?: string;
};

export function AuthRequiredModal() {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Detail>({});

  useEffect(() => {
    const onShow = (e: Event) => {
      const d = (e as CustomEvent<Detail>).detail ?? {};
      setDetail(d);
      setOpen(true);
    };
    window.addEventListener(EVENT, onShow);
    return () => window.removeEventListener(EVENT, onShow);
  }, []);

  const goAuth = (mode: "signin" | "signup") => {
    const plan = detail.plan ?? "monthly";
    const next = encodeURIComponent(detail.next ?? "/dashboard");
    setOpen(false);
    window.location.assign(`/auth?mode=${mode}&plan=${plan}&next=${next}`);
  };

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
              <LogIn className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-primary font-semibold truncate">
                Sign in required
              </p>
              <h2 className="text-lg font-semibold tracking-tight leading-snug">
                Sign in to continue to checkout
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            You need an account to subscribe so we can sync your Premium access.
            It only takes a moment — we'll bring you back to checkout right after.
          </p>

          <div className="mt-6 flex flex-col gap-2">
            <Button
              className="rounded-full shadow-soft w-full"
              onClick={() => goAuth("signup")}
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Create account & continue
            </Button>
            <Button
              variant="outline"
              className="rounded-full w-full"
              onClick={() => goAuth("signin")}
            >
              <LogIn className="h-4 w-4 mr-1.5" />
              I already have an account
            </Button>
          </div>

          <p className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3 w-3" />
            Secure checkout · Cancel anytime
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
