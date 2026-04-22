import { useEffect, useState } from "react";
import { CheckCircle2, FlaskConical, Play, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  openPremiumCheckout,
  enableSandboxMode,
  disableSandboxMode,
  isSandboxMode,
} from "@/lib/paddle";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PaddleHealthCheck } from "@/components/billing/PaddleHealthCheck";
import { SandboxLiveDemo } from "@/components/billing/SandboxLiveDemo";

type WebhookTestResult = {
  ok: boolean;
  status?: number;
  elapsed_ms?: number;
  event_id?: string;
  response_body?: string;
  error?: string;
  message?: string;
};

const OWNER_EMAIL = "setiawanmarcheline@gmail.com";

/**
 * Owner-only debug toggle. Exposes:
 *   • a sticky sandbox-mode switch (controls all checkout calls for this session)
 *   • a "Run test checkout" button that opens Paddle sandbox checkout
 *
 * After opening, a separate toast surfaces the resolved env + price id so we
 * can confirm which Paddle environment was actually used.
 */
export function SandboxCheckoutButton() {
  const { user, refreshProfile } = useAuth();
  const [opening, setOpening] = useState(false);
  const [sandbox, setSandbox] = useState(false);
  const [sendingWebhook, setSendingWebhook] = useState(false);
  const [lastWebhook, setLastWebhook] = useState<WebhookTestResult | null>(null);

  useEffect(() => {
    setSandbox(isSandboxMode());
  }, []);

  if (!user?.email || user.email.toLowerCase() !== OWNER_EMAIL) return null;

  const toggle = (next: boolean) => {
    setSandbox(next);
    if (next) {
      enableSandboxMode();
      toast.info("Sandbox mode ON — checkouts use Paddle sandbox.");
    } else {
      disableSandboxMode();
      toast.info("Sandbox mode OFF — checkouts use Paddle live.");
    }
  };

  const runTest = async () => {
    if (opening) return;
    setOpening(true);
    try {
      // Force sandbox for this run regardless of toggle state.
      enableSandboxMode();
      setSandbox(true);
      await openPremiumCheckout("monthly", { sandbox: true });
    } catch (e) {
      console.error("Sandbox checkout error", e);
      toast.error("Sandbox checkout failed. Check the function logs.");
    } finally {
      setOpening(false);
    }
  };

  const sendTestWebhook = async () => {
    if (sendingWebhook) return;
    setSendingWebhook(true);
    setLastWebhook(null);
    try {
      const { data, error } = await supabase.functions.invoke<WebhookTestResult>(
        "paddle-webhook-test",
        { body: {} },
      );
      if (error) {
        const result: WebhookTestResult = { ok: false, error: error.message };
        setLastWebhook(result);
        toast.error(`Webhook test failed: ${error.message}`);
        return;
      }
      setLastWebhook(data ?? { ok: false, error: "no_response" });
      if (data?.ok) {
        toast.success(
          `Webhook delivered — HTTP ${data.status} in ${data.elapsed_ms}ms`,
        );
        // Profile may have just been upgraded; refresh.
        void refreshProfile();
        window.dispatchEvent(new CustomEvent("studentos:billing-refresh"));
      } else {
        toast.error(
          `Webhook returned HTTP ${data?.status ?? "?"} — ${data?.response_body || data?.error || "unknown"}`,
        );
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setLastWebhook({ ok: false, error: message });
      toast.error(`Webhook test crashed: ${message}`);
    } finally {
      setSendingWebhook(false);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full border-dashed gap-1.5"
          title="Owner-only Paddle debug controls"
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>
            Paddle: <span className="font-medium">{sandbox ? "sandbox" : "live"}</span>
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-h-[80vh] overflow-y-auto space-y-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold">Paddle debug</div>
          <p className="text-xs text-muted-foreground">
            Owner-only. Sticky for this browser session.
          </p>
        </div>

        <PaddleHealthCheck />

        <label className="flex items-center justify-between gap-3 rounded-md border p-3">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">Sandbox mode</div>
            <div className="text-xs text-muted-foreground">
              All checkouts hit Paddle sandbox.
            </div>
          </div>
          <Switch checked={sandbox} onCheckedChange={toggle} />
        </label>

        <Button
          size="sm"
          className="w-full gap-1.5"
          onClick={runTest}
          disabled={opening}
        >
          <Play className="h-3.5 w-3.5" />
          {opening ? "Opening…" : "Run test checkout (sandbox)"}
        </Button>

        <SandboxLiveDemo />

        <div className="space-y-2 rounded-md border border-dashed p-3">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">Webhook delivery</div>
            <div className="text-xs text-muted-foreground">
              Sends a signed test event to your paddle-webhook function.
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="w-full gap-1.5"
            onClick={sendTestWebhook}
            disabled={sendingWebhook}
          >
            <Send className="h-3.5 w-3.5" />
            {sendingWebhook ? "Sending…" : "Send test webhook"}
          </Button>
          {lastWebhook && (
            <div
              className={`flex items-start gap-2 rounded-md border p-2 text-[11px] leading-snug ${
                lastWebhook.ok
                  ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/5 text-destructive"
              }`}
            >
              {lastWebhook.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <div className="space-y-0.5 break-words">
                <div className="font-medium">
                  {lastWebhook.ok ? "Delivered" : "Failed"} ·{" "}
                  HTTP {lastWebhook.status ?? "?"}
                  {typeof lastWebhook.elapsed_ms === "number" &&
                    ` · ${lastWebhook.elapsed_ms}ms`}
                </div>
                {lastWebhook.event_id && (
                  <div className="font-mono text-[10px] opacity-80">
                    {lastWebhook.event_id}
                  </div>
                )}
                {(lastWebhook.response_body || lastWebhook.error) && (
                  <div className="font-mono text-[10px] opacity-80">
                    {lastWebhook.response_body || lastWebhook.error}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <p className="text-[11px] leading-snug text-muted-foreground">
          The checkout toast shows the resolved environment + price id. The
          webhook test reports HTTP status from your edge function.
        </p>
      </PopoverContent>
    </Popover>
  );
}
