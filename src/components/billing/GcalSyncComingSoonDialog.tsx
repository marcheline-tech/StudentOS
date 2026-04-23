import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "gcal_sync_coming_soon_dismissed_v1";
const EVENT_NAME = "studentos:show-gcal-coming-soon";

/** Programmatically open the "Google Calendar sync coming soon" dialog. */
export function showGcalComingSoon() {
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

/**
 * One-time informational dialog shown to newly-premium users letting them
 * know the Google Calendar sync feature is still being rolled out.
 */
export function GcalSyncComingSoonDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = () => {
      if (localStorage.getItem(STORAGE_KEY) === "1") return;
      setOpen(true);
    };
    window.addEventListener(EVENT_NAME, handler as EventListener);
    return () => window.removeEventListener(EVENT_NAME, handler as EventListener);
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : dismiss())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <CalendarClock className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center">Google Calendar sync — coming soon</DialogTitle>
          <DialogDescription className="text-center">
            Thanks for upgrading! Heads up: <strong>Google Calendar sync</strong> is still being
            finalized and isn't live yet. We're rolling it out in the next few days — every other
            Premium feature is fully unlocked and ready to use right now.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button onClick={dismiss} className="w-full sm:w-auto">
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
