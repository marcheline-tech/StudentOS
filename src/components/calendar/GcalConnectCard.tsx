// Connect / disconnect card for Google Calendar export.
// Shown above the Calendar grid; reflects real connection state.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle, CalendarCheck2, CheckCircle2, Copy, Link2, Loader2, LogOut, RefreshCw, ShieldCheck, UploadCloud, Clock, Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  backfillAllEventsToGoogle, disconnectGcal, fetchGcalConnection, fetchGcalSyncHealth,
  startGcalConnect, updateGcalSyncFrequency, verifyGcalRedirectUri,
  type GcalConnection, type GcalSyncHealth, type RedirectVerifyResult, type SyncFrequency,
} from "@/lib/gcal";

function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "never";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "just now";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const GcalConnectCard = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [conn, setConn] = useState<GcalConnection | null>(null);
  const [health, setHealth] = useState<GcalSyncHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<RedirectVerifyResult | null>(null);
  const [savingFreq, setSavingFreq] = useState(false);

  const onChangeFrequency = async (freq: SyncFrequency) => {
    if (!conn || conn.sync_frequency === freq) return;
    setSavingFreq(true);
    try {
      await updateGcalSyncFrequency(freq);
      setConn({ ...conn, sync_frequency: freq });
      const labels: Record<SyncFrequency, string> = {
        manual: "Manual sync only",
        hourly: "Auto-sync every hour",
        daily: "Auto-sync once a day",
      };
      toast.success(labels[freq]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update sync frequency");
    } finally {
      setSavingFreq(false);
    }
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const c = await fetchGcalConnection();
      setConn(c);
      if (c) {
        try { setHealth(await fetchGcalSyncHealth()); } catch (e) { console.warn(e); }
      } else {
        setHealth(null);
      }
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
    if (status === "success") {
      toast.success("Google Calendar connected");
    } else {
      const msg = params.get("gcal_msg") || "connection failed";
      toast.error(`Google Calendar: ${msg}`);
      // Auto-run redirect URI check when Google rejects with a mismatch.
      if (msg.includes("redirect_uri_mismatch")) void onVerify();
    }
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
      // Refresh sync health so the banner reflects new sync timestamps + error counts.
      try { setHealth(await fetchGcalSyncHealth()); } catch (e) { console.warn(e); }
    }
  };

  const onVerify = async () => {
    setVerifying(true);
    try {
      const res = await verifyGcalRedirectUri();
      setVerifyResult(res);
      if (res.ok && res.match) toast.success("Redirect URI is correctly configured");
      else toast.error(res.message || "Redirect URI check failed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const copyUri = async () => {
    if (!verifyResult?.redirect_uri) return;
    try {
      await navigator.clipboard.writeText(verifyResult.redirect_uri);
      toast.success("Redirect URI copied");
    } catch {
      toast.error("Couldn't copy");
    }
  };

  return (
    <div className="glass rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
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
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={onVerify} disabled={busy || backfilling || verifying}>
                {verifying ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1.5" />}
                Check setup
              </Button>
              <Button size="sm" variant="outline" onClick={onBackfill} disabled={busy || backfilling || verifying}>
                {backfilling ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <UploadCloud className="h-4 w-4 mr-1.5" />}
                Push all events
              </Button>
              <Button size="sm" variant="outline" onClick={onDisconnect} disabled={busy || backfilling || verifying}>
                {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <LogOut className="h-4 w-4 mr-1.5" />}
                Disconnect
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={onVerify} disabled={busy || verifying}>
                {verifying ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1.5" />}
                Check setup
              </Button>
              <Button size="sm" onClick={onConnect} disabled={busy || verifying}>
                {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Link2 className="h-4 w-4 mr-1.5" />}
                Connect
              </Button>
            </div>
          )
        )}
      </div>

      {/* Connection status banner — visible whenever a connection exists */}
      {!loading && conn && (
        (() => {
          const lastSync = health?.lastSyncedAt ?? conn.last_synced_at ?? null;
          const errored = health?.errored ?? 0;
          const pending = health?.pending ?? 0;
          const total = health?.total ?? 0;
          const synced = health?.synced ?? 0;
          const hasErrors = errored > 0;
          return (
            <div
              className={`rounded-xl border p-3 text-xs ${
                hasErrors
                  ? "border-destructive/30 bg-destructive/5"
                  : "border-emerald-500/30 bg-emerald-500/5"
              }`}
            >
              <div className="flex items-start gap-2">
                {hasErrors ? (
                  <AlertTriangle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-500 shrink-0" />
                )}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="font-medium text-foreground">
                    {hasErrors
                      ? `${errored} event${errored === 1 ? "" : "s"} failed to sync`
                      : "Sync is healthy"}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Last sync: <span className="text-foreground">{formatRelative(lastSync)}</span>
                    </span>
                    <span>•</span>
                    <span>
                      <span className="text-foreground">{synced}</span> synced
                    </span>
                    {pending > 0 && (
                      <>
                        <span>•</span>
                        <span><span className="text-foreground">{pending}</span> pending</span>
                      </>
                    )}
                    {hasErrors && (
                      <>
                        <span>•</span>
                        <span className="text-destructive font-medium">{errored} errored</span>
                      </>
                    )}
                    {total === 0 && <span>No events yet — create one and it'll sync automatically.</span>}
                  </div>

                  {/* Auto-sync frequency selector */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Auto-sync:</span>
                    <Select
                      value={conn.sync_frequency}
                      onValueChange={(v) => onChangeFrequency(v as SyncFrequency)}
                      disabled={savingFreq}
                    >
                      <SelectTrigger className="h-7 w-[140px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual only</SelectItem>
                        <SelectItem value="hourly">Every hour</SelectItem>
                        <SelectItem value="daily">Once a day</SelectItem>
                      </SelectContent>
                    </Select>
                    {savingFreq && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                    {conn.sync_frequency !== "manual" && conn.last_auto_sync_at && (
                      <span className="text-muted-foreground">
                        · Last auto-sync {formatRelative(conn.last_auto_sync_at)}
                      </span>
                    )}
                  </div>

                  {hasErrors && (
                    <p className="text-muted-foreground">
                      Click <span className="text-foreground">Push all events</span> to retry. If errors persist, run <span className="text-foreground">Check setup</span>.
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={refresh}
                  disabled={loading}
                  className="h-7 px-2 shrink-0"
                  aria-label="Refresh status"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </div>
          );
        })()
      )}

      {verifyResult && (
        <div
          className={`rounded-xl border p-3 text-xs space-y-2 ${
            verifyResult.ok && verifyResult.match
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-destructive/30 bg-destructive/5"
          }`}
        >
          <div className="flex items-start gap-2">
            {verifyResult.ok && verifyResult.match ? (
              <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">
                {verifyResult.ok && verifyResult.match
                  ? "Redirect URI is configured correctly"
                  : "Redirect URI check failed"}
              </div>
              <div className="text-muted-foreground">{verifyResult.message}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 truncate rounded bg-muted px-2 py-1 text-[11px] text-foreground">
              {verifyResult.redirect_uri}
            </code>
            <Button size="sm" variant="ghost" onClick={copyUri} className="h-7 px-2">
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          {!(verifyResult.ok && verifyResult.match) && (
            <p className="text-muted-foreground">
              Add this exact URI to <span className="text-foreground">Authorized redirect URIs</span> in
              Google Cloud Console → APIs &amp; Services → Credentials → your OAuth 2.0 Client ID.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
