import { useEffect, useState, useCallback } from "react";
import { CheckCircle2, XCircle, Loader2, RefreshCw, Send, AlertCircle, RotateCw, Mail, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

type Status = "ok" | "warn" | "fail" | "checking";

type CheckRow = {
  key: string;
  label: string;
  status: Status;
  detail?: string;
};

type WebhookTestResult = {
  ok: boolean;
  status?: number;
  elapsed_ms?: number;
  event_id?: string;
  response_body?: string;
  error?: string;
};

type EventDiagnostics = {
  signature_ok?: boolean;
  environment?: string | null;
  notification_id?: string | null;
  reconciliation_path?: string;
  matched_email?: string | null;
  customer_id?: string | null;
  transaction_id?: string | null;
  raw_user_id?: string | null;
  raw_user_id_valid?: boolean;
  action?: string;
  profile_updated?: boolean;
  profile_update_error?: string | null;
  resolved_plan?: string | null;
  premium_until?: string | null;
  http_response_status?: number;
  handler_ms?: number;
  handler_error?: string | null;
};

type RecentEvent = {
  event_id: string;
  event_type: string;
  processed_at: string;
  user_id: string | null;
  diagnostics: EventDiagnostics;
};

const ICONS: Record<Status, JSX.Element> = {
  ok: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
  warn: <AlertCircle className="h-4 w-4 text-amber-500" />,
  fail: <XCircle className="h-4 w-4 text-destructive" />,
  checking: <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />,
};

export function PaddleHealthCheck() {
  const { user, profile, refreshProfile } = useAuth();
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [running, setRunning] = useState(false);
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [payerEmail, setPayerEmail] = useState("");
  const [syncingByEmail, setSyncingByEmail] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);

  const runChecks = useCallback(async () => {
    if (!user) return;
    setRunning(true);
    const next: CheckRow[] = [
      { key: "premium", label: "profile.is_premium", status: "checking" },
      { key: "events", label: "paddle_events entries", status: "checking" },
      { key: "webhook", label: "Latest webhook delivery", status: "checking" },
      { key: "subscription", label: "Subscription status", status: "checking" },
    ];
    setRows([...next]);

    // 1. Premium status from freshly-loaded profile
    await refreshProfile();
    const { data: prof } = await supabase
      .from("profiles")
      .select("is_premium, premium_until, plan, paddle_subscription_id, paddle_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const activeUntil = prof?.premium_until ? new Date(prof.premium_until) : null;
    const stillActive = activeUntil && activeUntil.getTime() > Date.now();
    next[0] = prof?.is_premium && stillActive
      ? {
          key: "premium",
          label: "profile.is_premium",
          status: "ok",
          detail: `Active${prof.plan ? ` · ${prof.plan}` : ""}${
            activeUntil ? ` until ${activeUntil.toLocaleDateString()}` : ""
          }`,
        }
      : {
          key: "premium",
          label: "profile.is_premium",
          status: "fail",
          detail: prof?.is_premium ? "Flag set but premium_until expired" : "Not premium",
        };

    // 2. paddle_events entries (owner-only RLS — safe call)
    const { data: events, error: eventsErr } = await supabase
      .from("paddle_events")
      .select("event_id, event_type, processed_at, user_id, diagnostics")
      .order("processed_at", { ascending: false })
      .limit(8);

    setRecentEvents(
      ((events ?? []) as Array<RecentEvent & { diagnostics: unknown }>).map((e) => ({
        ...e,
        diagnostics: (e.diagnostics ?? {}) as EventDiagnostics,
      })),
    );

    if (eventsErr) {
      next[1] = { key: "events", label: "paddle_events entries", status: "warn", detail: eventsErr.message };
    } else if (!events || events.length === 0) {
      next[1] = {
        key: "events",
        label: "paddle_events entries",
        status: "fail",
        detail: "No events recorded for your user_id yet",
      };
    } else {
      next[1] = {
        key: "events",
        label: "paddle_events entries",
        status: "ok",
        detail: `${events.length} event${events.length === 1 ? "" : "s"} · latest: ${events[0].event_type}`,
      };
    }

    // 3. Latest webhook delivery (any event in the table — proves Paddle reaches us)
    const { data: anyEvent } = await supabase
      .from("paddle_events")
      .select("event_type, processed_at")
      .order("processed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (anyEvent) {
      const when = new Date(anyEvent.processed_at);
      const mins = Math.round((Date.now() - when.getTime()) / 60_000);
      next[2] = {
        key: "webhook",
        label: "Latest webhook delivery",
        status: "ok",
        detail: `${anyEvent.event_type} · ${mins < 1 ? "just now" : `${mins} min ago`}`,
      };
    } else {
      next[2] = {
        key: "webhook",
        label: "Latest webhook delivery",
        status: "fail",
        detail: "No webhook ever recorded — check Paddle notification destination",
      };
    }

    // 4. Subscription status — paddle_subscription_id present + premium_until in future
    if (prof?.paddle_subscription_id && stillActive) {
      next[3] = {
        key: "subscription",
        label: "Subscription status",
        status: "ok",
        detail: `${prof.plan ?? "subscription"} · sub ${prof.paddle_subscription_id.slice(0, 12)}…`,
      };
    } else if (prof?.plan === "lifetime") {
      next[3] = { key: "subscription", label: "Subscription status", status: "ok", detail: "Lifetime — no subscription" };
    } else if (prof?.paddle_customer_id) {
      next[3] = {
        key: "subscription",
        label: "Subscription status",
        status: "warn",
        detail: "Customer exists but no active subscription",
      };
    } else {
      next[3] = {
        key: "subscription",
        label: "Subscription status",
        status: "fail",
        detail: "No Paddle customer linked to this account",
      };
    }

    setRows([...next]);
    setRunning(false);
  }, [user, refreshProfile]);

  useEffect(() => {
    void runChecks();
  }, [runChecks]);

  const sendTestWebhook = async () => {
    if (sending) return;
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke<WebhookTestResult>(
        "paddle-webhook-test",
        { body: {} },
      );
      if (error) {
        toast.error(`Webhook test failed: ${error.message}`);
        return;
      }
      if (data?.ok) {
        toast.success(`Webhook delivered — HTTP ${data.status} in ${data.elapsed_ms}ms`);
        await refreshProfile();
        await runChecks();
      } else {
        toast.error(
          `Webhook returned HTTP ${data?.status ?? "?"} — ${data?.response_body || data?.error || "unknown"}`,
        );
      }
    } finally {
      setSending(false);
    }
  };

  const syncSubscription = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        reason?: string;
        status?: string;
        plan?: string | null;
        premium_until?: string | null;
        is_premium?: boolean;
        subscription_id?: string;
        subscription_count?: number;
      }>("paddle-sync-subscription", { body: {} });

      if (error) {
        toast.error(`Sync failed: ${error.message}`);
        return;
      }
      if (!data?.ok) {
        const reason = data?.reason ?? "unknown";
        toast.error(`Sync failed: ${reason}`);
        return;
      }
      if (data.subscription_id) {
        toast.success(
          `Synced — ${data.plan ?? "subscription"} (${data.status})${
            data.premium_until ? ` until ${new Date(data.premium_until).toLocaleDateString()}` : ""
          }`,
        );
      } else {
        toast.message("Synced — no active Paddle subscription found");
      }
      await refreshProfile();
      await runChecks();
    } finally {
      setSyncing(false);
    }
  };

  const syncByPayerEmail = async () => {
    if (syncingByEmail) return;
    const email = payerEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Enter a valid payer email");
      return;
    }
    setSyncingByEmail(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        reason?: string;
        status?: string;
        plan?: string | null;
        premium_until?: string | null;
        is_premium?: boolean;
        subscription_id?: string;
        transaction_id?: string;
        customer_id?: string;
      }>("paddle-sync-subscription", { body: { payer_email: email } });

      if (error) {
        toast.error(`Sync failed: ${error.message}`);
        return;
      }
      if (!data?.ok) {
        toast.error(`Sync failed: ${data?.reason ?? "unknown"}`);
        return;
      }
      if (data.is_premium) {
        toast.success(
          `Linked Paddle customer · ${data.plan ?? "premium"}${
            data.premium_until ? ` until ${new Date(data.premium_until).toLocaleDateString()}` : ""
          }`,
        );
      } else {
        toast.message(`Customer found but no active purchase (${data.status ?? "unknown"})`);
      }
      await refreshProfile();
      await runChecks();
    } finally {
      setSyncingByEmail(false);
    }
  };

  const replayLatestTransaction = async () => {
    if (replaying) return;
    setReplaying(true);
    try {
      const email = payerEmail.trim().toLowerCase();
      const body = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? { payer_email: email }
        : {};
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        reason?: string;
        transaction_id?: string;
        webhook_status?: number;
        elapsed_ms?: number;
        webhook_response?: string;
      }>("paddle-replay-transaction", { body });

      if (error) {
        toast.error(`Replay failed: ${error.message}`);
        return;
      }
      if (!data?.ok) {
        toast.error(`Replay failed: ${data?.reason ?? "unknown"}`);
        return;
      }
      toast.success(
        `Replayed txn ${data.transaction_id?.slice(0, 12) ?? ""}… → webhook HTTP ${data.webhook_status} (${data.elapsed_ms}ms)`,
      );
      await refreshProfile();
      await runChecks();
    } finally {
      setReplaying(false);
    }
  };

  return (
    <div className="space-y-3 rounded-md border border-dashed p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-sm font-medium">Premium health check</div>
          <div className="text-xs text-muted-foreground">
            Diagnoses why your account isn't premium yet.
          </div>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 shrink-0"
          onClick={runChecks}
          disabled={running}
          title="Re-run checks"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.key} className="flex items-start gap-2 text-xs">
            <span className="mt-0.5 shrink-0">{ICONS[row.status]}</span>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{row.label}</div>
              {row.detail && (
                <div className="text-[11px] text-muted-foreground break-words">{row.detail}</div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={sendTestWebhook}
          disabled={sending}
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? "Sending…" : "Test event"}
        </Button>
        <Button
          size="sm"
          variant="default"
          className="gap-1.5"
          onClick={syncSubscription}
          disabled={syncing}
          title="Re-check Paddle and update your profile"
        >
          <RotateCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing…" : "Sync Paddle"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="gap-1.5"
          onClick={replayLatestTransaction}
          disabled={replaying}
          title="Re-poll Paddle for your latest transaction and replay it as a webhook"
        >
          <History className={`h-3.5 w-3.5 ${replaying ? "animate-spin" : ""}`} />
          {replaying ? "Replaying…" : "Replay last txn"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={async () => {
            await refreshProfile();
            await runChecks();
            toast.success("Profile refreshed");
          }}
          disabled={running}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="space-y-1.5 rounded-md border bg-muted/30 p-2">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <Mail className="h-3.5 w-3.5" />
          Sync using payer email
        </div>
        <p className="text-[11px] leading-snug text-muted-foreground">
          Use this if you paid with a different email than your account email.
        </p>
        <div className="flex gap-1.5">
          <Input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="payer@example.com"
            value={payerEmail}
            onChange={(e) => setPayerEmail(e.target.value)}
            disabled={syncingByEmail}
            maxLength={255}
            className="h-8 text-xs"
          />
          <Button
            size="sm"
            variant="default"
            className="gap-1.5 shrink-0"
            onClick={syncByPayerEmail}
            disabled={syncingByEmail || !payerEmail.trim()}
          >
            {syncingByEmail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCw className="h-3.5 w-3.5" />
            )}
            Link
          </Button>
        </div>
      </div>

      {profile && !profile.is_premium && (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Tip: if "Send test event" turns the row green, your webhook is wired correctly — real
          purchases will activate premium automatically.
        </p>
      )}
    </div>
  );
}
