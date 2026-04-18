// Owner-only admin page for issuing promo codes that grant premium days.
// Access is gated both client-side (by email) and server-side (RPCs check email).
import { Fragment, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronRight, Copy, Download, Link2, Loader2, Plus, Trash2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  adminCreatePromoCode, adminDeletePromoCode, adminExportPromoCodesCsv,
  adminListPromoCodes, type AdminPromoCode,
} from "@/lib/promoCodes";
import { PromoRedeemersList } from "@/components/admin/PromoRedeemersList";
import { RedemptionsChart } from "@/components/admin/RedemptionsChart";
import { PromoQrPopover } from "@/components/admin/PromoQrPopover";

const OWNER_EMAIL = "setiawanmarcheline@gmail.com";

const AdminPromoCodes = () => {
  const { user, loading } = useAuth();
  const [codes, setCodes] = useState<AdminPromoCode[]>([]);
  const [fetching, setFetching] = useState(true);
  const [creating, setCreating] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [exporting, setExporting] = useState(false);

  // Derived totals across all loaded codes.
  const totalRedemptions = codes.reduce((sum, c) => sum + c.redemptions_used, 0);
  const totalDaysGranted = codes.reduce((sum, c) => sum + c.redemptions_used * c.days_granted, 0);
  const remainingCapacity = codes.reduce(
    (sum, c) => sum + Math.max(0, c.max_redemptions - c.redemptions_used),
    0,
  );

  // Form state.
  const [code, setCode] = useState("");
  const [days, setDays] = useState<number>(30);
  const [maxRedemptions, setMaxRedemptions] = useState<number>(50);
  const [expiresAt, setExpiresAt] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const isOwner = !!user?.email && user.email.toLowerCase() === OWNER_EMAIL;

  useEffect(() => {
    if (!isOwner) return;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner]);

  const refresh = async () => {
    setFetching(true);
    try {
      setCodes(await adminListPromoCodes());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load codes");
    } finally {
      setFetching(false);
    }
  };

  const onCreate = async () => {
    if (!code.trim() || days <= 0 || maxRedemptions <= 0) {
      toast.error("Fill in code, days, and max redemptions");
      return;
    }
    setCreating(true);
    try {
      const res = await adminCreatePromoCode({
        code: code.trim().toUpperCase(),
        days_granted: days,
        max_redemptions: maxRedemptions,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        notes: notes.trim() || null,
      });
      if (!res.ok) {
        toast.error(humanizeReason(res.reason));
        return;
      }
      toast.success(`Code ${res.code} created`);
      setCode("");
      setNotes("");
      await refresh();
    } finally {
      setCreating(false);
    }
  };

  const onDelete = async (id: string, codeText: string) => {
    if (!confirm(`Delete code ${codeText}? Existing redemptions stay valid for those users.`)) return;
    try {
      await adminDeletePromoCode(id);
      toast.success("Code deleted");
      setCodes((prev) => prev.filter((c) => c.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  const onExportCsv = async () => {
    setExporting(true);
    try {
      const csv = await adminExportPromoCodesCsv();
      // Prepend BOM so Excel detects UTF-8 correctly.
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ts = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `promo-codes-${ts}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't export CSV");
    } finally {
      setExporting(false);
    }
  };

  const copy = (text: string, label = "Copied") => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(label),
      () => toast.error("Copy failed"),
    );
  };

  // Use the crawler-friendly meta wrapper URL so social previews render with
  // proper Open Graph + Twitter Card tags. The wrapper instantly redirects
  // real users to /redeem/<CODE> on the SPA.
  const copyShareLink = (codeText: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
    const url = `${supabaseUrl}/functions/v1/redeem-meta/${encodeURIComponent(codeText)}`;
    copy(url, "Share link copied");
  };

  if (loading) {
    return (
      <main className="min-h-screen hero-bg grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!isOwner) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1.5" /> Dashboard</Link>
            </Button>
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <section className="container pt-8 pb-4 animate-fade-up">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" />
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Promo codes</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Hand out premium days. Each redemption also credits a referral to your account.
        </p>

        {/* Summary stats — derived from already-loaded codes. */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Active codes" value={codes.length} loading={fetching} />
          <StatCard label="Total redemptions" value={totalRedemptions} loading={fetching} />
          <StatCard
            label="Premium days granted"
            value={totalDaysGranted}
            loading={fetching}
            hint={`${totalDaysGranted.toLocaleString()} days across all redeemers`}
            highlight
          />
          <StatCard label="Remaining capacity" value={remainingCapacity} loading={fetching} />
        </div>
      </section>

      {/* 30-day redemptions chart — refreshes when codes list changes. */}
      <section className="container pb-4 animate-fade-up">
        <RedemptionsChart refreshKey={codes.length} />
      </section>

      <section className="container pb-6 grid lg:grid-cols-[1fr_1.4fr] gap-4 animate-fade-up">
        <Card className="glass">
          <CardHeader>
            <CardTitle className="text-base">Create a new code</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pc-code">Code</Label>
              <Input
                id="pc-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. STUDY30"
                maxLength={32}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pc-days">Days granted</Label>
                <Input
                  id="pc-days"
                  type="number"
                  min={1}
                  max={3650}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pc-max">Max redemptions</Label>
                <Input
                  id="pc-max"
                  type="number"
                  min={1}
                  max={100000}
                  value={maxRedemptions}
                  onChange={(e) => setMaxRedemptions(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pc-exp">Expires (optional)</Label>
              <Input
                id="pc-exp"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pc-notes">Notes (optional)</Label>
              <Input
                id="pc-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Reddit launch giveaway"
                maxLength={200}
              />
            </div>
            <Button onClick={onCreate} disabled={creating} variant="premium" className="w-full">
              {creating ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Plus className="h-4 w-4 mr-1.5" />}
              Create code
            </Button>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Active codes</CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={onExportCsv}
              disabled={exporting || codes.length === 0}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 mr-1.5" />
              )}
              Export CSV
            </Button>
          </CardHeader>
          <CardContent>
            {fetching ? (
              <div className="py-8 grid place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : codes.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No codes yet — create one on the left.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Days</TableHead>
                      <TableHead className="text-right">Used</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {codes.map((c) => {
                      const exhausted = c.redemptions_used >= c.max_redemptions;
                      const expired = c.expires_at && new Date(c.expires_at) < new Date();
                      const isOpen = !!expanded[c.id];
                      const hasRedemptions = c.redemptions_used > 0;
                      return (
                        <Fragment key={c.id}>
                          <TableRow key={c.id}>
                            <TableCell className="pr-0">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6"
                                disabled={!hasRedemptions}
                                onClick={() => setExpanded((p) => ({ ...p, [c.id]: !p[c.id] }))}
                                aria-label={isOpen ? "Collapse" : "Expand"}
                                aria-expanded={isOpen}
                              >
                                {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              </Button>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm">{c.code}</span>
                                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copy(c.code)} aria-label="Copy code" title="Copy code">
                                  <Copy className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-6 w-6"
                                  onClick={() => copyShareLink(c.code)}
                                  aria-label="Copy share link"
                                  title={`Copy ${window.location.origin}/redeem/${c.code}`}
                                >
                                  <Link2 className="h-3 w-3" />
                                </Button>
                                <PromoQrPopover code={c.code} />
                                {(exhausted || expired) && (
                                  <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded border border-muted-foreground/30 text-muted-foreground">
                                    {expired ? "Expired" : "Full"}
                                  </span>
                                )}
                              </div>
                              {c.notes && <div className="text-xs text-muted-foreground mt-0.5">{c.notes}</div>}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{c.days_granted}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {c.redemptions_used} / {c.max_redemptions}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {c.expires_at ? new Date(c.expires_at).toLocaleDateString() : "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => onDelete(c.id, c.code)}
                                aria-label="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isOpen && hasRedemptions && (
                            <TableRow key={`${c.id}-redeemers`} className="bg-muted/20 hover:bg-muted/20">
                              <TableCell colSpan={6} className="py-1">
                                <PromoRedeemersList promoCodeId={c.id} />
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

function humanizeReason(r?: string): string {
  switch (r) {
    case "duplicate_code": return "That code already exists.";
    case "invalid_code": return "Code must be 3–32 characters.";
    case "invalid_days": return "Days must be between 1 and 3650.";
    case "invalid_max_redemptions": return "Max redemptions must be between 1 and 100000.";
    case "not_authorized": return "You're not authorized to do that.";
    default: return r ?? "Couldn't create code";
  }
}

// Compact stat tile used in the summary row at the top of the page.
function StatCard({
  label, value, hint, loading, highlight,
}: {
  label: string;
  value: number;
  hint?: string;
  loading?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={`glass rounded-xl px-4 py-3 ${
        highlight ? "ring-1 ring-primary/40 bg-primary/5" : ""
      }`}
    >
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${highlight ? "text-primary" : ""}`}>
        {loading ? "—" : value.toLocaleString()}
      </div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{hint}</div>}
    </div>
  );
}

export default AdminPromoCodes;
