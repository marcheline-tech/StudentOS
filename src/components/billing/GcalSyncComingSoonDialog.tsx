import { useEffect, useRef, useState } from "react";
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

const STORAGE_KEY = "gcal_sync_coming_soon_ack_v2";
const EVENT_NAME = "studentos:show-gcal-coming-soon";

type GateDetail = { resolve: (proceed: boolean) => void };

/**
 * Show the "Google Calendar sync coming soon" notice BEFORE checkout and
 * wait for the user to acknowledge. Resolves to `true` if they want to
 * continue to payment, `false` if they cancel. Once acknowledged, future
 * calls resolve to `true` immediately so we don't nag returning users.
 */
export function confirmGcalComingSoon(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(true);
  try {
    if (localStorage.getItem(STORAGE_KEY) === "1") return Promise.resolve(true);
  } catch {
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    window.dispatchEvent(
      new CustomEvent<GateDetail>(EVENT_NAME, { detail: { resolve } }),
    );
  });
}

/**
 * Pre-checkout informational dialog letting users know Google Calendar sync
 * is still being rolled out before they pay. The user must acknowledge to
 * proceed; cancelling aborts the checkout flow.
 */
export function GcalSyncComingSoonDialog() {
  const [open, setOpen] = useState(false);
  const resolverRef = useRef<((proceed: boolean) => void) | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<GateDetail>).detail;
      resolverRef.current = detail?.resolve ?? null;
      setOpen(true);
    };
    window.addEventListener(EVENT_NAME, handler as EventListener);
    return () => window.removeEventListener(EVENT_NAME, handler as EventListener);
  }, []);

  const finish = (proceed: boolean) => {
    if (proceed) {
      try {
        localStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* ignore */
      }
    }
    resolverRef.current?.(proceed);
    resolverRef.current = null;
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : finish(false))}>
      <DialogContent className="sm:max-w-md [&>button[type='button']]:hidden">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <CalendarClock className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center">
            Heads up before you upgrade
          </DialogTitle>
          <DialogDescription className="text-center">
            <strong>Google Calendar sync</strong> is still being finalized and
            isn't live yet. We're rolling it out in the next few days. Every
            other Premium feature is fully unlocked the moment your payment
            goes through.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-center">
          <Button variant="outline" onClick={() => finish(false)} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button onClick={() => finish(true)} className="w-full sm:w-auto">
            Got it — continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
