import { initializePaddle, Paddle } from "@paddle/paddle-js";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Paddle client-side token is publishable (safe to ship in the bundle).
// Falls back to env var so it can be overridden per-environment if needed.
const PADDLE_CLIENT_TOKEN = (
  import.meta.env.VITE_PADDLE_CLIENT_TOKEN ?? "live_6dcc218ddbd5589a9130b3f437c"
).trim();

let paddleInstance: Paddle | undefined;
let initPromise: Promise<Paddle | undefined> | null = null;
let initializedForToken: string | null = null;

/**
 * Initialize Paddle.js using the official npm package.
 * Safe to call multiple times — returns the same singleton instance.
 */
export async function initPaddle(token?: string): Promise<Paddle | undefined> {
  if (paddleInstance && (!token || initializedForToken === token)) {
    return paddleInstance;
  }
  if (initPromise && (!token || initializedForToken === token)) {
    return initPromise;
  }

  const clientToken = token || PADDLE_CLIENT_TOKEN;
  if (!clientToken) {
    console.warn("[Paddle] Client token not configured. Set VITE_PADDLE_CLIENT_TOKEN or pass token at checkout.");
    return undefined;
  }

  initPromise = initializePaddle({
    environment: "production",
    token: clientToken,
    eventCallback: (event) => {
      // eslint-disable-next-line no-console
      console.debug("[Paddle event]", event);
    },
  });

  paddleInstance = await initPromise;
  initializedForToken = clientToken;

  if (paddleInstance) {
    // eslint-disable-next-line no-console
    console.log("[Paddle] Initialized successfully");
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
 */
export async function openPremiumCheckout(
  plan: "monthly" | "yearly" | "lifetime" = "monthly"
): Promise<void> {
  // 1) Ensure user is signed in.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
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
    body: { plan },
  });
  if (error || !data?.transactionId) {
    console.error("paddle-checkout error", error, data);
    toast.error("Couldn't start checkout. Please try again.");
    return;
  }

  // 3) Ensure Paddle is initialized (lazy if not done on app load).
  const paddle = await initPaddle(data.clientToken);
  if (!paddle) {
    toast.error("Payment system not ready. Please try again.");
    return;
  }

  // 4) Open overlay checkout.
  paddle.Checkout.open({
    transactionId: data.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: `${window.location.origin}/dashboard?paddle=success`,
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
  customerEmail?: string
): Promise<void> {
  // 1) Ensure user is signed in.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    window.dispatchEvent(
      new CustomEvent("studentos:auth-required", {
        detail: { next: window.location.pathname + window.location.search },
      })
    );
    return;
  }

  // 2) Ensure Paddle is initialized.
  const paddle = await initPaddle();
  if (!paddle) {
    toast.error("Payment system not ready. Please try again.");
    return;
  }

  // 3) Open overlay checkout with price ID (subscription mode).
  paddle.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    customer: customerEmail ? { email: customerEmail } : undefined,
    customData: { user_id: sessionData.session.user.id },
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: `${window.location.origin}/dashboard?paddle=success`,
    },
  });
}
