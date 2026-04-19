import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareHeart, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { WidgetHeader } from "./WidgetHeader";

export function FeedbackCard() {
  const [open, setOpen] = useState(false);

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[220px] flex flex-col">
      <WidgetHeader icon={MessageSquareHeart} label="Feedback" />
      <p className="mt-4 text-sm text-muted-foreground flex-1">
        Found a bug or have an idea? Tell us — every note helps shape what we build next.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="premium" className="rounded-full">Send feedback</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Send feedback</DialogTitle>
              <DialogDescription>
                Your message goes straight to the team — usually replied to within a day.
              </DialogDescription>
            </DialogHeader>
            <FeedbackForm compact onSent={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link to="/feedback">
            Open page <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
