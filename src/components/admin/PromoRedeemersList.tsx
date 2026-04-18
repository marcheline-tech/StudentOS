// Lazy-loaded list of users who redeemed a given promo code.
// Fetched on demand when the user expands the row to keep the table snappy.
import { useEffect, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { adminListPromoRedemptions, type AdminPromoRedemption } from "@/lib/promoCodes";
import { toast } from "sonner";

export function PromoRedeemersList({ promoCodeId }: { promoCodeId: string }) {
  const [items, setItems] = useState<AdminPromoRedemption[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const rows = await adminListPromoRedemptions(promoCodeId);
        if (!cancelled) setItems(rows);
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof Error ? e.message : "Couldn't load redeemers");
          setItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [promoCodeId]);

  if (loading) {
    return (
      <div className="py-3 grid place-items-center">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="py-3 text-xs text-muted-foreground flex items-center gap-1.5">
        <Users className="h-3.5 w-3.5" /> No redemptions yet.
      </div>
    );
  }

  return (
    <div className="py-2 space-y-1">
      <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
        <Users className="h-3.5 w-3.5" /> Recent redeemers ({items.length})
      </div>
      <ul className="space-y-1">
        {items.map((r) => (
          <li
            key={`${r.user_id}-${r.redeemed_at}`}
            className="flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-md bg-muted/40"
          >
            <span className="truncate">
              <span className="font-medium">{r.display_name || r.email || r.user_id.slice(0, 8)}</span>
              {r.email && r.display_name && (
                <span className="text-muted-foreground ml-1">({r.email})</span>
              )}
            </span>
            <span className="text-muted-foreground tabular-nums shrink-0">
              {new Date(r.redeemed_at).toLocaleDateString(undefined, {
                month: "short", day: "numeric", year: "numeric",
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
