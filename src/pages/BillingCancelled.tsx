import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const BillingCancelled = () => {
  const navigate = useNavigate();

  useEffect(() => {
    toast.message("No charge made", {
      description: "You closed the checkout — your card wasn't billed.",
    });
    const t = setTimeout(() => navigate("/dashboard", { replace: true }), 50);
    return () => clearTimeout(t);
  }, [navigate]);

  return (
    <main className="min-h-screen hero-bg grid place-items-center">
      <div className="glass rounded-2xl px-6 py-5 text-sm text-muted-foreground">
        Returning to your dashboard…
      </div>
    </main>
  );
};

export default BillingCancelled;
