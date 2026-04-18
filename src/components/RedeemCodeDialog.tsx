// Reusable redeem-code dialog. Tries promo first, then referral.
import { useState } from "react";
import { Loader2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { redeemAnyCode } from "@/lib/promoCodes";
import { useAuth } from "@/hooks/useAuth";

type Props = {
  /** Optional custom trigger; defaults to a small outline button. */
  trigger?: React.ReactNode;
};

export const RedeemCodeDialog = ({ trigger }: Props) => {
  const { refreshProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await redeemAnyCode(code);
      if (res.ok) {
        toast.success(res.message);
        setCode("");
        setOpen(false);
        await refreshProfile();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <Ticket className="h-4 w-4 mr-1.5" /> Redeem code
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[420px] rounded-2xl">
        <DialogHeader>
          <DialogTitle>Redeem a code</DialogTitle>
          <DialogDescription>
            Enter a referral or promo code to add premium days to your account.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. STUDY30"
          maxLength={32}
          autoFocus
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !code.trim()} variant="premium">
            {busy && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            Redeem
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
