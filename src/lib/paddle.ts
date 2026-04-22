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
    const next =
      window.location.pathname + window.location.search + "#pricing";
    window.dispatchEvent(
      new CustomEvent("studentos:auth-required", {
        detail: { plan, next },
      })
    );
    return;
  }

  // 2) Ask the edge function to create a transaction.
  const { data, error } = await supabase.functions.invoke("paddle-checkout", {
    body: { plan, sandbox },
  });
  if (error || !data?.transactionId) {
    console.error("paddle-checkout error", { error, data });
    track("checkout.failed", {
      plan,
      sandbox,
      reason: "transaction_create_failed",
      error: error?.message ?? null,
      backend_error: data?.error ?? null,
      backend_detail: data?.detail ?? null,
    });
    const reason =
      data?.error === "paddle_not_configured"
        ? "Paddle isn't fully configured on the server."
        : data?.error === "lifetime_not_configured"
          ? "Lifetime checkout isn't configured."
          : data?.error === "paddle_error"
            ? `Paddle rejected the request${data?.detail?.error?.code ? ` (${data.detail.error.code})` : ""}.`
            : "Couldn't start checkout. Please try again.";
    toast.error(reason);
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

  // 4) Open overlay checkout.
  paddle.Checkout.open({
    transactionId: data.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: `${window.location.origin}/dashboard?paddle=success${sandbox ? "&env=sandbox" : ""}`,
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
        detail: { next: window.location.pathname + window.location.search },
      })
    );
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
      successUrl: `${window.location.origin}/dashboard?paddle=success${sandbox ? "&env=sandbox" : ""}`,
    },
  });
}
