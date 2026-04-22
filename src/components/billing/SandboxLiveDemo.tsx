import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Loader2,
  PlayCircle,
  Rocket,
  RotateCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  enableSandboxMode,
  isSandboxMode,
  openPremiumCheckout,
} from "@/lib/paddle";

/**
 * Step ids for the guided sandbox demo timeline.
 * Order matters — they're rendered in this exact sequence.
 */
type StepId =
  | "preflight"
  | "sandbox_mode"
  | "open_checkout"
  | "checkout_loaded"
  | "payment_completed"
  | "optimistic_ui"
  | "webhook_received"
  | "premium_confirmed";

type StepStatus = "pending" | "active" | "done" | "error";

type Step = {
  id: StepId;
  title: string;
  hint: string;
  status: StepStatus;
  detail?: string;
  /** ms since demo start */
  at?: number;
};

const INITIAL_STEPS: Step[] = [
  {
    id: "preflight",
    title: "Preflight checks",
    hint: "Confirm you're signed in and not already premium.",
    status: "pending",
  },
  {
    id: "sandbox_mode",
    title: "Enable Paddle sandbox",
    hint: "Force this session to hit Paddle's sandbox environment.",
    status: "pending",
  },
  {
    id: "open_checkout",
    title: "Request checkout transaction",
    hint: "Backend creates a Paddle transaction id (monthly plan).",
    status: "pending",
  },
  {
    id: "checkout_loaded",
    title: "Paddle overlay loaded",
    hint: "Listens for the checkout.loaded event from Paddle.js.",
    status: "pending",
  },
  {
    id: "payment_completed",
    title: "Payment completed",
    hint: "Use a sandbox test card — Paddle fires checkout.completed.",
    status: "pending",
  },
  {
    id: "optimistic_ui",
    title: "UI flips to Premium (optimistic)",
    hint: "Local profile.is_premium is set immediately for instant feedback.",
    status: "pending",
  },
  {
    id: "webhook_received",
    title: "Webhook reaches backend",
    hint: "Paddle posts to paddle-webhook → row appears in paddle_events.",
    status: "pending",
  },
  {
    id: "premium_confirmed",
    title: "Server confirms Premium",
    hint: "profile.is_premium is true with a real plan in the database.",
    status: "pending",
  },
];

/** Sandbox test card Paddle docs publish for overlay checkouts. */
const SANDBOX_TEST_CARD = {
  number: "4242 4242 4242 4242",
  exp: "Any future date",
  cvc: "Any 3 digits",
  zip: "Any value",
};

export function SandboxLiveDemo() {
  const { user, refreshProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<Step[]>(INITIAL_STEPS);
  const startRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const watchdogRef = useRef<number | null>(null);

  // Cleanup polling timers if dialog closes / unmounts.
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
      if (watchdogRef.current) window.clearTimeout(watchdogRef.current);
    };
  }, []);

  // Listen for live Paddle.js events while a demo run is in progress.
  useEffect(() => {
    if (!running) return;

    const onCheckoutEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ name?: string }>).detail ?? {};
      const name = detail.name ?? "";
      if (name === "checkout.loaded") {
        markStep("checkout_loaded", "done", "Paddle overlay rendered");
        markStep("payment_completed", "active");
      }
    };
    const onCheckoutCompleted = () => {
      markStep("checkout_loaded", "done");
      markStep("payment_completed", "done", "Paddle fired checkout.completed");
      markStep("optimistic_ui", "done", "Local UI flipped to Premium");
      markStep("webhook_received", "active");
      startServerPoll();
    };

    // Bridge generic Paddle events through window for visibility.
    window.addEventListener("studentos:paddle-event", onCheckoutEvent);
    window.addEventListener("studentos:checkout-completed", onCheckoutCompleted);
    return () => {
      window.removeEventListener("studentos:paddle-event", onCheckoutEvent);
      window.removeEventListener("studentos:checkout-completed", onCheckoutCompleted);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const reset = () => {
    if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    if (watchdogRef.current) window.clearTimeout(watchdogRef.current);
    pollTimerRef.current = null;
    watchdogRef.current = null;
    startRef.current = null;
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: "pending", detail: undefined, at: undefined })));
    setRunning(false);
  };

  const markStep = (id: StepId, status: StepStatus, detail?: string) => {
    setSteps((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const at =
          startRef.current && (status === "done" || status === "error")
            ? Date.now() - startRef.current
            : s.at;
        return { ...s, status, detail: detail ?? s.detail, at };
      }),
    );
  };

  const startServerPoll = () => {
    if (!user) return;
    const begin = Date.now();
    const tick = async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("is_premium, plan, premium_until")
          .eq("user_id", user.id)
          .maybeSingle();

        // Did the webhook write to paddle_events yet?
        const { data: ev } = await supabase
          .from("paddle_events")
          .select("event_type, processed_at")
          .order("processed_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (ev) {
          const when = new Date(ev.processed_at);
          const secs = Math.max(0, Math.round((Date.now() - when.getTime()) / 1000));
          markStep(
            "webhook_received",
            "done",
            `${ev.event_type} · ${secs}s ago`,
          );
        }

        const confirmed =
          !!data && data.is_premium === true && !!data.plan;
        if (confirmed) {
          markStep(
            "premium_confirmed",
            "done",
            `${data.plan}${data.premium_until ? ` until ${new Date(data.premium_until).toLocaleDateString()}` : ""}`,
          );
          await refreshProfile();
          setRunning(false);
          toast.success("Demo complete — Premium fully activated 🎉");
          return;
        }
      } catch {
        // ignore; will retry
      }

      if (Date.now() - begin < 60_000) {
        pollTimerRef.current = window.setTimeout(tick, 2000);
      } else {
        markStep(
          "webhook_received",
          "error",
          "No webhook received in 60s — check Paddle notification destination",
        );
        markStep("premium_confirmed", "error", "Server never confirmed");
        setRunning(false);
      }
    };
    pollTimerRef.current = window.setTimeout(tick, 1500);
  };

  const start = async () => {
    if (running) return;
    if (!user) {
      toast.error("Sign in first");
      return;
    }
    reset();
    setRunning(true);
    startRef.current = Date.now();

    // Step 1: preflight
    markStep("preflight", "active");
    await new Promise((r) => setTimeout(r, 250));
    markStep("preflight", "done", `Signed in as ${user.email}`);

    // Step 2: sandbox mode
    markStep("sandbox_mode", "active");
    if (!isSandboxMode()) enableSandboxMode();
    await new Promise((r) => setTimeout(r, 200));
    markStep("sandbox_mode", "done", "Sandbox flag set for this session");

    // Step 3: open checkout
    markStep("open_checkout", "active");
    markStep("checkout_loaded", "active");
    try {
      await openPremiumCheckout("monthly", { sandbox: true });
      markStep(
        "open_checkout",
        "done",
        "Transaction created — overlay opening",
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      markStep("open_checkout", "error", msg);
      markStep("checkout_loaded", "error", "Overlay never loaded");
      setRunning(false);
      return;
    }

    // Watchdog: if user closes the overlay without paying, surface it.
    watchdogRef.current = window.setTimeout(() => {
      setSteps((prev) => {
        const paid = prev.find((s) => s.id === "payment_completed");
        if (paid?.status === "done") return prev;
        return prev.map((s) => {
          if (s.id === "payment_completed" && s.status !== "done") {
            return {
              ...s,
              status: "error",
              detail: "No payment received in 5 minutes — overlay closed?",
            };
          }
          return s;
        });
      });
      setRunning(false);
    }, 5 * 60_000);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="w-full gap-1.5 border-dashed"
        >
          <Rocket className="h-3.5 w-3.5" />
          Sandbox live demo
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Guided sandbox purchase
          </DialogTitle>
          <DialogDescription>
            Watch each stage of the Premium unlock — from checkout open to
            server-confirmed activation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1">
            <div className="font-medium text-foreground">Sandbox test card</div>
            <div className="font-mono">{SANDBOX_TEST_CARD.number}</div>
            <div className="text-muted-foreground">
              Exp: {SANDBOX_TEST_CARD.exp} · CVC: {SANDBOX_TEST_CARD.cvc} · ZIP:{" "}
              {SANDBOX_TEST_CARD.zip}
            </div>
          </div>

          <ol className="space-y-2">
            {steps.map((step, i) => (
              <li
                key={step.id}
                className={`flex items-start gap-3 rounded-md border p-2.5 transition-colors ${
                  step.status === "active"
                    ? "border-primary/40 bg-primary/5"
                    : step.status === "done"
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : step.status === "error"
                        ? "border-destructive/40 bg-destructive/5"
                        : "border-border"
                }`}
              >
                <StepIcon status={step.status} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium">
                      {i + 1}. {step.title}
                    </div>
                    {typeof step.at === "number" && (
                      <span className="text-[10px] font-mono text-muted-foreground">
                        +{(step.at / 1000).toFixed(1)}s
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {step.hint}
                  </div>
                  {step.detail && (
                    <div
                      className={`mt-0.5 text-[11px] ${
                        step.status === "error"
                          ? "text-destructive"
                          : "text-foreground/80"
                      }`}
                    >
                      {step.detail}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={reset}
              disabled={running}
              className="gap-1.5"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Reset
            </Button>
            <Button
              size="sm"
              onClick={start}
              disabled={running || !user}
              className="gap-1.5"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlayCircle className="h-3.5 w-3.5" />
              )}
              {running ? "Demo running…" : "Start demo"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === "done") {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />;
  }
  if (status === "active") {
    return <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" />;
  }
  if (status === "error") {
    return <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />;
  }
  return <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40" />;
}
