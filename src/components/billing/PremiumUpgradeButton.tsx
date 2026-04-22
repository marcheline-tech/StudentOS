import { useState } from "react";
import { Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openDirectCheckout } from "@/lib/paddle";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

export function PremiumUpgradeButton() {
  const { user } = useAuth();
  const [opening, setOpening] = useState(false);

  const handleClick = async () => {
    if (opening || !user) return;
    setOpening(true);
    try {
      const { data, error } = await supabase.functions.invoke("paddle-prices", {
        body: {},
      });
      if (error || !data?.monthly) {
        console.error("paddle-prices error", error, data);
        toast.error("Couldn't load pricing. Please try again.");
        return;
      }
      await openDirectCheckout(data.monthly, user.email ?? undefined);
    } catch (e) {
      console.error("Checkout error", e);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="premium"
      className="rounded-full"
      onClick={handleClick}
      disabled={opening}
    >
      <Crown className="h-3.5 w-3.5 mr-1.5" />
      <span className="hidden sm:inline">Upgrade to Premium</span>
      <span className="sm:hidden">Upgrade</span>
    </Button>
  );
}
