import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const EMOJIS = ["📘","📕","📗","📙","🧪","🧬","📐","🧮","🌍","🎨","💻","⚖️","🧠","📜"];

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (id: string) => void;
};

export const NewSubjectDialog = ({ open, onOpenChange, onCreated }: Props) => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📘");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    if (!name.trim()) return toast.error("Name your subject");
    setBusy(true);
    const { data, error } = await supabase
      .from("subjects")
      .insert({ user_id: user.id, name: name.trim().slice(0, 60), emoji })
      .select("id")
      .single();
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Subject added");
    setName(""); setEmoji("📘");
    onOpenChange(false);
    onCreated(data!.id);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>New subject</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-11 rounded-xl" placeholder="Biology" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Emoji</Label>
            <div className="mt-2 grid grid-cols-7 gap-2">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`h-10 rounded-lg text-lg transition ${emoji === e ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70"}`}
                >{e}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy} className="rounded-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
