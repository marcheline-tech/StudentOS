// Modal that shows the user's Lifetime receipt card with download (PNG) and
// share-link copy actions. Auto-creates the card on first open.
import { useEffect, useRef, useState } from "react";
import { Crown, Download, Loader2, Share2, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toPng } from "html-to-image";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { LifetimeCard, type LifetimeCardData } from "./LifetimeCard";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type CardResp = {
  slug: string;
  display_name: string | null;
  purchased_at: string;
};

export function LifetimeReceiptDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<CardResp | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      const { data, error: fnErr } = await supabase.functions.invoke(
        "lifetime-card-create",
        { body: {} }
      );
      if (cancelled) return;
      if (fnErr || !data || (data as { error?: string }).error) {
        const code = (data as { error?: string } | null)?.error ?? "unknown";
        setError(code);
        setLoading(false);
        return;
      }
      setCard(data as CardResp);
      setLoading(false);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const shareUrl = card
    ? `${window.location.origin}/lifetime/${card.slug}`
    : "";

  const downloadPng = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    try {
      // Use the card's own dimensions; pixelRatio 2 for crisp output.
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#0b0b10",
      });
      const link = document.createElement("a");
      link.download = `studentos-lifetime-${card?.slug ?? "card"}.png`;
      link.href = dataUrl;
      link.click();
      toast.success(t("lifetimeCard.toast.downloaded"));
    } catch (e) {
      console.error("PNG export failed", e);
      toast.error(t("lifetimeCard.toast.downloadFailed"));
    } finally {
      setDownloading(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(t("lifetimeCard.toast.copied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("lifetimeCard.toast.copyFailed"));
    }
  };

  const cardData: LifetimeCardData | null = card
    ? {
        displayName: card.display_name ?? "Lifetime member",
        purchasedAt: card.purchased_at,
      }
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-amber-500" />
            {t("lifetimeCard.title")}
          </DialogTitle>
          <DialogDescription>
            {t("lifetimeCard.description")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            {t("lifetimeCard.loading")}
          </div>
        ) : error ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm text-destructive">
              {error === "not_lifetime"
                ? t("lifetimeCard.notLifetime")
                : t("lifetimeCard.error")}
            </p>
          </div>
        ) : cardData ? (
          <div className="space-y-4">
            {/* Visual preview, scaled to fit the dialog. The hidden full-size
                clone is what gets exported to PNG so quality stays sharp. */}
            <div className="rounded-xl overflow-hidden border border-border/60 bg-black">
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
                    // Scale the 1040px-wide card to the container width.
                    // Using clamp so it works on small screens too.
                    // The actual scale value is set via CSS var below.
                  }}
                  ref={(el) => {
                    if (!el) return;
                    const update = () => {
                      const parent = el.parentElement;
                      if (!parent) return;
                      const w = parent.clientWidth;
                      el.style.setProperty("--scale", String(w / 1040));
                    };
                    update();
                    const ro = new ResizeObserver(update);
                    if (el.parentElement) ro.observe(el.parentElement);
                  }}
                >
                  <LifetimeCard ref={cardRef} data={cardData} />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={downloadPng}
                disabled={downloading}
                className="flex-1"
              >
                {downloading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("lifetimeCard.preparing")}
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    {t("lifetimeCard.downloadPng")}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={copyShareLink}
                className="flex-1"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    {t("lifetimeCard.copied")}
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 mr-2" />
                    {t("lifetimeCard.copyLink")}
                  </>
                )}
              </Button>
            </div>

            {shareUrl && (
              <p className="text-[11px] font-mono text-muted-foreground text-center break-all">
                {shareUrl}
              </p>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
