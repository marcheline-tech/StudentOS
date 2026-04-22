import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openPremiumCheckout, enableSandboxMode } from "@/lib/paddle";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const OWNER_EMAIL = "setiawanmarcheline@gmail.com";

/**
 * Dev-only "Test checkout (sandbox)" button. Only renders for the owner email.
 * Forces a Paddle sandbox transaction so upgrades can be validated end-to-end
 * without charging real users.
 */
export function SandboxCheckoutButton() {
  const { user } = useAuth();
  const [opening, setOpening] = useState(false);

  if (!user?.email || user.email.toLowerCase() !== OWNER_EMAIL) return null;

  const handleClick = async () => {
    if (opening) return;
    setOpening(true);
    try {
      enableSandboxMode();
      toast.info("Opening sandbox checkout — no real charge will be made.");
      await openPremiumCheckout("monthly", { sandbox: true });
    } catch (e) {
      console.error("Sandbox checkout error", e);
      toast.error("Sandbox checkout failed. Check the function logs.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      className="rounded-full border-dashed gap-1.5"
      onClick={handleClick}
      disabled={opening}
      title="Owner-only: opens Paddle sandbox checkout"
    >
      <FlaskConical className="h-3.5 w-3.5" />
      <span>Test checkout (sandbox)</span>
    </Button>
  );
}
