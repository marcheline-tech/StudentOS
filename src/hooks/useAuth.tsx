import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { claimPendingReferral } from "@/lib/referrals";
import { getTrialState, hasEffectivePremium, type TrialState } from "@/lib/trial";

type Profile = {
  id: string;
  user_id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  email: string | null;
  user_type: "high_school" | "college" | null;
  onboarded: boolean;
  is_premium: boolean;
  premium_until: string | null;
  plan: string | null;
  trial_started_at: string | null;
  trial_expires_at: string | null;
};

type AuthCtx = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** Trial state derived from the loaded profile. */
  trial: TrialState;
  /** True if the user has premium access *right now* via paid plan OR active trial. */
  isPremiumActive: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (uid: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", uid)
      .maybeSingle();
    setProfile((data as Profile) ?? null);
  };

  useEffect(() => {
    // 1) listener first
    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        // defer DB calls to avoid deadlock
        setTimeout(() => loadProfile(sess.user.id), 0);
        // Attach pending ?ref= code (if any) to the new user. Idempotent + safe.
        if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
          setTimeout(() => { void claimPendingReferral(); }, 0);
        }
      } else {
        setProfile(null);
      }
    });

    // 2) then check existing session
    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) loadProfile(sess.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const trial = useMemo(() => getTrialState(profile), [profile]);
  const isPremiumActive = useMemo(() => hasEffectivePremium(profile), [profile]);

  // Auto-refresh the profile right after the trial expires so the UI flips
  // back to the free/locked state without requiring a full reload.
  useEffect(() => {
    if (!trial.isActive || trial.remainingMs <= 0) return;
    const t = window.setTimeout(() => {
      void refreshProfile();
    }, trial.remainingMs + 500);
    return () => window.clearTimeout(t);
  }, [trial.isActive, trial.remainingMs]);

  // Re-gate immediately when the trial is consumed by a premium-gated action.
  useEffect(() => {
    const onConsumed = () => {
      void refreshProfile();
    };
    window.addEventListener("studentos:trial-consumed", onConsumed);
    return () => window.removeEventListener("studentos:trial-consumed", onConsumed);
  }, []);

  return (
    <Ctx.Provider
      value={{
        session,
        user,
        profile,
        loading,
        trial,
        isPremiumActive,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
