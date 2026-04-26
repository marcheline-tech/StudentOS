import { initializePaddle, Paddle } from "@paddle/paddle-js";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { track } from "@/lib/analytics";

// Paddle client-side token is publishable (safe to ship in the bundle).
// Falls back to env var so it can be overridden per-environment if needed.
const PADDLE_CLIENT_TOKEN = (
  import.meta.env.VITE_PADDLE_CLIENT_TOKEN ?? "live_6dcc218ddbd5589a9130b3f437c"
).trim();

let paddleInstance: Paddle | undefined;
let initPromise: Promise<Paddle | undefined> | null = null;
let initializedForToken: string | null = null;
let initializedEnvironment: "production" | "sandbox" | null = null;

const SANDBOX_FLAG_KEY = "studentos:paddle-sandbox";

const currentReturnPath = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete("paddle");
  url.searchParams.delete("env");
  url.searchParams.delete("return_to");
  return `${url.pathname}${url.search}${url.hash}` || "/dashboard";
};

const checkoutSuccessUrl = (sandbox: boolean) => {
  const url = new URL("/dashboard", window.location.origin);
  url.searchParams.set("paddle", "success");
  if (sandbox) url.searchParams.set("env", "sandbox");
  url.searchParams.set("return_to", currentReturnPath());
  return url.toString();
};

/**
 * Whether the app is currently in Paddle sandbox mode (sticky for the session).
 * Activated by visiting any URL with `?paddle=sandbox` (cleared with `?paddle=live`).
 */
export function isSandboxMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get("paddle");
    if (flag === "sandbox") {
      window.sessionStorage.setItem(SANDBOX_FLAG_KEY, "1");
      return true;
    }
    if (flag === "live") {
      window.sessionStorage.removeItem(SANDBOX_FLAG_KEY);
      return false;
    }
    return window.sessionStorage.getItem(SANDBOX_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

/** Force-enable sandbox mode for this browser session. */
export function enableSandboxMode(): void {
  try {
    window.sessionStorage.setItem(SANDBOX_FLAG_KEY, "1");
  } catch {
    // ignore
  }
}

/** Force-disable sandbox mode for this browser session. */
export function disableSandboxMode(): void {
  try {
    window.sessionStorage.removeItem(SANDBOX_FLAG_KEY);
  } catch {
    // ignore
  }
}

interface CheckoutErrorPayload {
  ok?: boolean;
  error?: string;
  environment?: string;
  http_status?: number;
  paddle_code?: string | null;
  paddle_type?: string | null;
  paddle_detail?: string | null;
  env_mismatch?: string | null;
  message?: string;
  diagnostics?: {
    requested_sandbox?: boolean;
    resolved_env?: string;
    api_key_prefix?: string | null;
    client_token_prefix?: string | null;
    has_api_key?: boolean;
    has_client_token?: boolean;
    has_price_monthly?: boolean;
    has_price_yearly?: boolean;
    has_price_lifetime?: boolean;
  };
}

/**
 * Render a structured Paddle backend error into a sonner toast that surfaces
 * the actual failure mode (env mismatch, missing config, Paddle rejection).
 * Sensitive values (full keys/tokens) are never shown — only safe prefixes
 * already masked by the edge function.
 */
function showCheckoutErrorToast(
  data: CheckoutErrorPayload | null | undefined,
  invokeError?: string | null
): void {
  if (!data && invokeError) {
    toast.error("Checkout request failed", { description: invokeError });
    return;
  }
  const code = data?.error ?? "unknown";
  const env = data?.environment ?? data?.diagnostics?.resolved_env ?? "?";

  const titleByCode: Record<string, string> = {
    paddle_not_configured: "Paddle isn't fully configured on the server",
    lifetime_not_configured: "Lifetime checkout isn't configured",
    paddle_error: "Paddle rejected the request",
    env_mismatch: "Paddle environment mismatch — checkout blocked",
    api_key_malformed: "Paddle server API key is malformed",
    unauthorized: "You need to be signed in",
    missing_auth: "Missing authentication",
    internal: "Server error while creating checkout",
  };
  const title = titleByCode[code] ?? `Checkout failed (${code})`;

  // Build a multi-line description with the diagnostic details.
  const lines: string[] = [];
  lines.push(`env: ${env}`);
  if (data?.env_mismatch) lines.push(`⚠ ${data.env_mismatch}`);
  if (data?.paddle_code) lines.push(`paddle.code: ${data.paddle_code}`);
  if (data?.paddle_type) lines.push(`paddle.type: ${data.paddle_type}`);
  if (data?.paddle_detail) lines.push(`detail: ${data.paddle_detail}`);
  if (data?.http_status) lines.push(`http: ${data.http_status}`);
  if (code === "paddle_not_configured" && data?.diagnostics) {
    const d = data.diagnostics;
    lines.push(
      `keys → api:${d.has_api_key ? "✓" : "✗"} token:${d.has_client_token ? "✓" : "✗"} price:${d.has_price_monthly ? "✓" : "✗"}`
    );
  }
  if (data?.diagnostics?.api_key_prefix) {
    lines.push(`api key: ${data.diagnostics.api_key_prefix}`);
  }
  if (data?.diagnostics?.client_token_prefix) {
    lines.push(`client token: ${data.diagnostics.client_token_prefix}`);
  }
  if (invokeError) lines.push(`invoke: ${invokeError}`);

  toast.error(title, {
    description: lines.join("\n"),
    duration: 12000,
  });
}

/**
 * Initialize Paddle.js using the official npm package.
 * Safe to call multiple times — returns the same singleton instance.
 * Pass `environment: "sandbox"` + the sandbox client token to switch.
 */
export async function initPaddle(
  token?: string,
  environment: "production" | "sandbox" = "production"
): Promise<Paddle | undefined> {
  if (
    paddleInstance &&
    (!token || initializedForToken === token) &&
    initializedEnvironment === environment
  ) {
    return paddleInstance;
  }
  // If we're switching environments, clear the cached instance so we re-init.
  if (initializedEnvironment && initializedEnvironment !== environment) {
    paddleInstance = undefined;
    initPromise = null;
  }
  if (initPromise && (!token || initializedForToken === token) && initializedEnvironment === environment) {
    return initPromise;
  }

  const clientToken = token || PADDLE_CLIENT_TOKEN;
  if (!clientToken) {
    console.warn("[Paddle] Client token not configured. Set VITE_PADDLE_CLIENT_TOKEN or pass token at checkout.");
    return undefined;
  }

  initPromise = initializePaddle({
    environment,
    token: clientToken,
    eventCallback: (event) => {
      // eslint-disable-next-line no-console
      console.debug("[Paddle event]", event);
      // Map a few high-signal Paddle.js events into our analytics stream.
      try {
        const name = (event as unknown as { name?: string })?.name ?? "";
        const data = (event as unknown as { data?: unknown })?.data ?? {};
        if (name === "checkout.loaded") {
          track("checkout.opened", { environment, paddle_event: name });
        } else if (name === "checkout.completed") {
          track("checkout.completed", { environment, paddle_event: name, data });
          // Instant UI: notify the app so it can optimistically flip to Premium
          // and start polling the backend until the webhook lands.
          try {
            window.dispatchEvent(
              new CustomEvent("studentos:checkout-completed", {
                detail: { environment, data },
              })
            );
          } catch {
            // ignore
          }
        } else if (name === "checkout.closed") {
          // Fired when the user dismisses the overlay without paying.
          track("checkout.cancelled", { environment, paddle_event: name });
        } else if (name === "checkout.payment.failed") {
          track("payment.failed", { environment, paddle_event: name, data });
        } else if (name === "checkout.error") {
          track("checkout.failed", { environment, paddle_event: name, data });
        }
      } catch {
        // analytics must never break Paddle
      }
    },
  });

  paddleInstance = await initPromise;
  initializedForToken = clientToken;
  initializedEnvironment = environment;

  if (paddleInstance) {
    // eslint-disable-next-line no-console
    console.log(`[Paddle] Initialized successfully (${environment})`);
  } else {
    console.warn("[Paddle] Initialization returned undefined");
  }

  return paddleInstance;
}

/**
 * Get the current Paddle instance without triggering init.
 * Useful for components that need to check readiness.
 */
export function getPaddle(): Paddle | undefined {
  return paddleInstance;
}

/**
 * Open the Paddle overlay checkout for the chosen plan.
 * Reuses the global Paddle instance if already initialized,
 * otherwise initializes lazily using the token from the backend.
 *
 * Set `sandbox: true` (or rely on the URL/sessionStorage flag) to use sandbox.
 */
export async function openPremiumCheckout(
  plan: "monthly" | "yearly" | "lifetime" = "monthly",
  options: { sandbox?: boolean } = {}
): Promise<void> {
  const sandbox = options.sandbox ?? isSandboxMode();
  track("checkout.initiated", { plan, sandbox, mode: "transaction" });

  // 1) Ensure user is signed in.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    track("checkout.failed", { plan, sandbox, reason: "not_signed_in" });
    const next = currentReturnPath();
    window.dispatchEvent(
      new CustomEvent("studentos:auth-required", {
        detail: { plan, next },
      })
    );
    return;
  }

  // 1b) Pre-checkout notice: Google Calendar sync isn't live yet.
  const { confirmGcalComingSoon } = await import(
    "@/components/billing/GcalSyncComingSoonDialog"
  );
  const proceed = await confirmGcalComingSoon();
  if (!proceed) {
    track("checkout.cancelled", { plan, sandbox, reason: "gcal_notice_cancelled" });
    return;
  }

  // 2) Ask the edge function to create a transaction. The function always
  //    returns HTTP 200 with { ok: false, … } on failure so we can read the
  //    structured payload (env mismatch, missing price, Paddle rejection).
  const { data, error } = await supabase.functions.invoke("paddle-checkout", {
    body: { plan, sandbox },
  });
  if (error || !data?.ok || !data?.transactionId) {
    console.error("paddle-checkout error", { error, data });
    track("checkout.failed", {
      plan,
      sandbox,
      reason: "transaction_create_failed",
      error: error?.message ?? null,
      backend_error: data?.error ?? null,
      paddle_code: data?.paddle_code ?? null,
      env_mismatch: data?.env_mismatch ?? null,
      diagnostics: data?.diagnostics ?? null,
    });
    showCheckoutErrorToast(data, error?.message);
    return;
  }

  // 3) Ensure Paddle is initialized in the right environment.
  const env: "production" | "sandbox" =
    data.environment === "sandbox" ? "sandbox" : "production";
  const paddle = await initPaddle(data.clientToken, env);
  if (!paddle) {
    track("checkout.failed", { plan, sandbox, reason: "paddle_init_failed" });
    toast.error("Payment system not ready. Please try again.");
    return;
  }

  // 4) Open overlay checkout. Surface the resolved env + price id as a
  //    debug toast so we can see which Paddle environment was actually used.
  const debugInfo: string[] = [
    `env: ${data.environment ?? env}`,
    data.priceId ? `price: ${String(data.priceId).slice(0, 14)}…` : null,
    data.apiBase ? `api: ${String(data.apiBase).replace(/^https?:\/\//, "")}` : null,
  ].filter(Boolean) as string[];
  toast.info(`Opening Paddle checkout (${plan})`, {
    description: debugInfo.join(" • "),
    duration: 6000,
  });

  paddle.Checkout.open({
    transactionId: data.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: checkoutSuccessUrl(sandbox),
    },
  });
}

/**
 * Open Paddle overlay checkout directly with a price ID (subscription mode).
 * Uses the already-initialized Paddle instance. Passes customer email
 * and user_id via customData so the backend webhook can link the payment.
 */
export async function openDirectCheckout(
  priceId: string,
  customerEmail?: string,
  options: { sandbox?: boolean; clientToken?: string } = {}
): Promise<void> {
  const sandbox = options.sandbox ?? isSandboxMode();
  track("checkout.initiated", { priceId, sandbox, mode: "direct" });

  // 1) Ensure user is signed in.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    track("checkout.failed", { priceId, sandbox, reason: "not_signed_in" });
    window.dispatchEvent(
      new CustomEvent("studentos:auth-required", {
        detail: { next: currentReturnPath() },
      })
    );
    return;
  }

  // 1b) Pre-checkout notice: Google Calendar sync isn't live yet.
  const { confirmGcalComingSoon } = await import(
    "@/components/billing/GcalSyncComingSoonDialog"
  );
  const proceedGate = await confirmGcalComingSoon();
  if (!proceedGate) {
    track("checkout.cancelled", { priceId, sandbox, reason: "gcal_notice_cancelled" });
    return;
  }

  // 2) Ensure Paddle is initialized for the right environment.
  const env: "production" | "sandbox" = sandbox ? "sandbox" : "production";
  const paddle = await initPaddle(options.clientToken, env);
  if (!paddle) {
    track("checkout.failed", { priceId, sandbox, reason: "paddle_init_failed" });
    toast.error("Payment system not ready. Please try again.");
    return;
  }

  // 3) Open overlay checkout with price ID (subscription mode).
  paddle.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    customer: customerEmail ? { email: customerEmail } : undefined,
    customData: { user_id: sessionData.session.user.id, sandbox },
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: checkoutSuccessUrl(sandbox),
    },
  });
}
