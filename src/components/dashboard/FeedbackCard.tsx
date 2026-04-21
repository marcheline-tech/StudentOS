import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareHeart, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader icon={MessageSquareHeart} label={t("widgets.feedback.label")} />
      <p className="mt-4 text-sm text-muted-foreground flex-1">
        {t("widgets.feedback.intro")}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="premium" className="rounded-full">
              {t("widgets.feedback.send")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("widgets.feedback.dialogTitle")}</DialogTitle>
              <DialogDescription>
                {t("widgets.feedback.dialogDesc")}
              </DialogDescription>
            </DialogHeader>
            <FeedbackForm compact onSent={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link to="/feedback">
            {t("widgets.feedback.openPage")} <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
