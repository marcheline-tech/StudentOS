// Renders a QR code for a promo code's redeem URL inside a popover.
// Used on the admin promo codes page so the owner can quickly grab a QR
// for posters, Instagram stories, etc. The QR encodes /redeem/<CODE> on
// the current origin and can be downloaded as a PNG.
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Loader2, QrCode as QrCodeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";

interface Props {
  code: string;
}

export function PromoQrPopover({ code }: Props) {
  const [open, setOpen] = useState(false);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const url = `${window.location.origin}/redeem/${encodeURIComponent(code)}`;

  // Lazy-generate the QR only when the popover first opens — keeps the
  // table cheap to render even when there are dozens of codes.
  useEffect(() => {
    if (!open || dataUrl) return;
    let cancelled = false;
    setLoading(true);
    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((png) => {
        if (!cancelled) setDataUrl(png);
      })
      .catch(() => {
        if (!cancelled) toast.error("Couldn't generate QR");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, dataUrl, url]);

  const onDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `promo-${code}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("QR downloaded");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6"
          aria-label="Show QR code"
          title="Show QR code"
        >
          <QrCodeIcon className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
          QR for <span className="font-mono normal-case text-foreground">{code}</span>
        </div>
        <div className="aspect-square w-full rounded-lg bg-white grid place-items-center overflow-hidden border">
          {loading || !dataUrl ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <img src={dataUrl} alt={`QR code for promo ${code}`} className="w-full h-full" />
          )}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground break-all">{url}</p>
        <Button
          size="sm"
          variant="outline"
          className="w-full mt-2"
          onClick={onDownload}
          disabled={!dataUrl}
        >
          <Download className="h-3.5 w-3.5 mr-1.5" /> Download PNG
        </Button>
      </PopoverContent>
    </Popover>
  );
}
