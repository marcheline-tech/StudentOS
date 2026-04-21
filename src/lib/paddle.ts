// Paddle.js loader + checkout opener. Loads the official Paddle.js script,
// initializes it with the client token returned from our edge function, and
// opens the overlay checkout for a transaction id.
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (env: "sandbox" | "production") => void };
      Initialized?: boolean;
      Initialize: (opts: { token: string; eventCallback?: (e: unknown) => void }) => void;
      Checkout: {
        open: (opts: {
          transactionId?: string;
          settings?: Record<string, unknown>;
        }) => void;
      };
    };
  }
}

const SCRIPT_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";
let scriptPromise: Promise<void> | null = null;

function loadPaddleScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no_window"));
  if (window.Paddle) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("paddle_load_failed")));
      return;
    }
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("paddle_load_failed"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

let initializedFor: string | null = null;

export async function openPremiumCheckout(
  plan: "monthly" | "yearly" | "lifetime" = "monthly"
): Promise<void> {
  // 1) Make sure user is signed in. If not, show a sign-in prompt modal first.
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
  if (error || !data?.transactionId || !data?.clientToken) {
    console.error("paddle-checkout error", error, data);
    toast.error("Couldn't start checkout. Please try again.");
    return;
  }

  // 3) Load Paddle.js and initialize once per client token.
  try {
    await loadPaddleScript();
  } catch (e) {
    console.error(e);
    toast.error("Couldn't load Paddle. Please try again.");
    return;
  }
  if (!window.Paddle) {
    toast.error("Paddle failed to initialize.");
    return;
  }

  if (initializedFor !== data.clientToken) {
    window.Paddle.Environment.set(data.environment === "live" ? "production" : "sandbox");
    window.Paddle.Initialize({
      token: data.clientToken,
      eventCallback: (e) => {
        // Useful for debugging in dev
        // eslint-disable-next-line no-console
        console.debug("[Paddle event]", e);
      },
    });
    initializedFor = data.clientToken;
  }

  // 4) Open overlay checkout.
  window.Paddle.Checkout.open({
    transactionId: data.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "dark",
      successUrl: `${window.location.origin}/dashboard?paddle=success`,
    },
  });
}
