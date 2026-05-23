// Public-facing page that renders a Lifetime member card by slug.
// SEO via OG meta is handled by the lifetime-card-share edge function.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Crown, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LifetimeCard, type LifetimeCardData } from "@/components/billing/LifetimeCard";

export default function LifetimeCardView() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LifetimeCardData | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const load = async () => {
      const { data: rows } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: Array<{ display_name: string | null; purchased_at: string }> | null }>)(
        "get_public_lifetime_card",
        { _slug: slug },
      );
      if (cancelled) return;
      const row = rows?.[0];
      if (row) {
        setData({
          displayName: row.display_name ?? "Lifetime member",
          purchasedAt: row.purchased_at,
        });
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Update <title> + meta for direct visits (bots get OG via edge function).
  useEffect(() => {
    if (!data) return;
    document.title = `${data.displayName} · Lifetime member · StudentOS`;
  }, [data]);

  return (
    <main className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/60">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="font-semibold tracking-tight">
            StudentOS
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/pricing">{t("lifetimeCardView.viewPlans")}</Link>
          </Button>
        </div>
      </header>

      <section className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-3xl">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground py-16">
              <Loader2 className="h-5 w-5 animate-spin" />
              <p className="text-sm">{t("common.loading")}</p>
            </div>
          ) : !data ? (
            <div className="text-center py-16 space-y-3">
              <p className="text-lg font-semibold">{t("lifetimeCardView.notFoundTitle")}</p>
              <p className="text-sm text-muted-foreground">
                {t("lifetimeCardView.notFoundBody")}
              </p>
              <Button asChild className="mt-4">
                <Link to="/">{t("lifetimeCardView.backHome")}</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-1 text-xs font-mono uppercase tracking-[0.14em]">
                  <Crown className="h-3.5 w-3.5" />
                  {t("lifetimeCardView.eyebrow")}
                </div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  {t("lifetimeCardView.title", { name: data.displayName })}
                </h1>
                <p className="text-sm text-muted-foreground max-w-xl mx-auto">
                  {t("lifetimeCardView.subtitle")}
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden border border-border/60 bg-black mx-auto">
                <div
                  style={{
                    width: "100%",
                    aspectRatio: "1040 / 585",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      transform: "scale(var(--scale))",
                      transformOrigin: "top left",
                    }}
                    ref={(el) => {
                      if (!el) return;
                      const update = () => {
                        const parent = el.parentElement;
                        if (!parent) return;
                        el.style.setProperty(
                          "--scale",
                          String(parent.clientWidth / 1040)
                        );
                      };
                      update();
                      const ro = new ResizeObserver(update);
                      if (el.parentElement) ro.observe(el.parentElement);
                    }}
                  >
                    <LifetimeCard data={data} />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button asChild size="lg">
                  <Link to="/auth">{t("lifetimeCardView.ctaSignup")}</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/pricing">{t("lifetimeCardView.ctaPricing")}</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="border-t border-border/60">
        <div className="max-w-5xl mx-auto px-6 py-4 text-xs text-muted-foreground text-center">
          © {new Date().getFullYear()} StudentOS
        </div>
      </footer>
    </main>
  );
}
