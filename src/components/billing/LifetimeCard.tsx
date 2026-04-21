// Visual Lifetime member card. Used both inside the share dialog (for export
// to PNG via html-to-image) and on the public /lifetime/:slug page.
import { Crown } from "lucide-react";
import { forwardRef } from "react";

export type LifetimeCardData = {
  displayName: string;
  purchasedAt: string; // ISO
};

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export const LifetimeCard = forwardRef<HTMLDivElement, { data: LifetimeCardData }>(
  function LifetimeCard({ data }, ref) {
    return (
      <div
        ref={ref}
        // Fixed dimensions so the PNG export is always the same size & layout,
        // regardless of viewport. 1040x585 ≈ 16:9-ish for nice social previews.
        style={{
          width: 1040,
          height: 585,
          background:
            "linear-gradient(135deg, #0b0b10 0%, #16161f 50%, #1a1a26 100%)",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          color: "#ffffff",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Gold glow */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(60% 60% at 80% 20%, rgba(245,158,11,0.18) 0%, rgba(245,158,11,0) 70%)",
          }}
        />
        {/* Inner card */}
        <div
          style={{
            position: "absolute",
            inset: 56,
            borderRadius: 28,
            background: "rgba(17,17,26,0.85)",
            border: "1.5px solid rgba(245,158,11,0.35)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.05), 0 30px 60px rgba(0,0,0,0.4)",
            padding: 48,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Header row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background:
                    "linear-gradient(135deg, #fde68a 0%, #f59e0b 50%, #b45309 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#0b0b10",
                  fontWeight: 800,
                  fontSize: 22,
                }}
              >
                S
              </div>
              <div style={{ fontSize: 22, fontWeight: 600, color: "#f5f5f7" }}>
                StudentOS
              </div>
            </div>
            <div
              style={{
                width: 110,
                height: 110,
                borderRadius: "50%",
                background:
                  "linear-gradient(135deg, #fde68a 0%, #f59e0b 50%, #b45309 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 12px 40px rgba(245,158,11,0.35)",
              }}
            >
              <Crown size={56} color="#0b0b10" strokeWidth={2.5} />
            </div>
          </div>

          {/* Body */}
          <div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: 6,
                background:
                  "linear-gradient(135deg, #fde68a 0%, #f59e0b 50%, #b45309 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                marginBottom: 24,
              }}
            >
              LIFETIME MEMBER
            </div>
            <div
              style={{
                fontSize: 76,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: "-0.02em",
                color: "#ffffff",
                marginBottom: 16,
                wordBreak: "break-word",
              }}
            >
              {data.displayName || "Lifetime member"}
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 500,
                color: "#a1a1aa",
              }}
            >
              Member since {fmtDate(data.purchasedAt)}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.08)",
              paddingTop: 24,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 16,
              color: "#71717a",
            }}
          >
            <span>Premium forever · No renewals · No expiry</span>
            <span style={{ color: "#a78bfa" }}>studentos.app</span>
          </div>
        </div>
      </div>
    );
  }
);
