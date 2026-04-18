// Connect / disconnect card for Google Calendar export.
// Shown above the Calendar grid; reflects real connection state.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarCheck2, Link2, Loader2, LogOut, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  backfillAllEventsToGoogle, disconnectGcal, fetchGcalConnection,
  startGcalConnect, type GcalConnection,
} from "@/lib/gcal";

export const GcalConnectCard = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [conn, setConn] = useState<GcalConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      setConn(await fetchGcalConnection());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) refresh();
  }, [user]);

  // Surface the OAuth result returned via ?gcal=success|error&gcal_msg=...
  useEffect(() => {
    const status = params.get("gcal");
    if (!status) return;
    if (status === "success") toast.success("Google Calendar connected");
    else toast.error(`Google Calendar: ${params.get("gcal_msg") || "connection failed"}`);
    params.delete("gcal");
    params.delete("gcal_msg");
    setParams(params, { replace: true });
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onConnect = async () => {
    setBusy(true);
    try {
      await startGcalConnect("/calendar");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start Google sign-in");
      setBusy(false);
    }
  };

  const onDisconnect = async () => {
    setBusy(true);
    try {
      await disconnectGcal();
      toast.success("Google Calendar disconnected");
      setConn(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't disconnect");
    } finally {
      setBusy(false);
    }
  };

  const onBackfill = async () => {
    setBackfilling(true);
    setProgress({ done: 0, total: 0 });
    try {
      const res = await backfillAllEventsToGoogle((done, total) => setProgress({ done, total }));
      if (res.total === 0) {
        toast.info("No events to push yet");
      } else if (res.failed === 0) {
        toast.success(`Pushed ${res.succeeded} event${res.succeeded === 1 ? "" : "s"} to Google`);
      } else {
        toast.warning(`Pushed ${res.succeeded} of ${res.total} — ${res.failed} failed`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Backfill failed");
    } finally {
      setBackfilling(false);
      setProgress(null);
    }
  };

  return (
    <div className="glass rounded-2xl p-4 flex items-center gap-3 flex-wrap">
      <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
        <CalendarCheck2 className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">Google Calendar</div>
        <div className="text-xs text-muted-foreground truncate">
          {loading
            ? "Checking connection…"
            : conn
              ? backfilling && progress
                ? <>Pushing events to Google… {progress.done}/{progress.total}</>
                : <>Connected as <span className="text-foreground">{conn.google_user_email ?? "your Google account"}</span> — new events sync automatically.</>
              : "Push your study sessions, exams, and deadlines to Google Calendar."}
        </div>
      </div>
      {!loading && (
        conn ? (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={onBackfill} disabled={busy || backfilling}>
              {backfilling ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <UploadCloud className="h-4 w-4 mr-1.5" />}
              Push all events
            </Button>
            <Button size="sm" variant="outline" onClick={onDisconnect} disabled={busy || backfilling}>
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <LogOut className="h-4 w-4 mr-1.5" />}
              Disconnect
            </Button>
          </div>
        ) : (
          <Button size="sm" onClick={onConnect} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Link2 className="h-4 w-4 mr-1.5" />}
            Connect
          </Button>
        )
      )}
    </div>
  );
};
