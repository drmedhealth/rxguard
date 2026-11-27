import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "RxGuard: AI medication manager and drug interaction checker";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview, rendered once at build time. Solid colours only. */
export default function OpenGraphImage() {
  const pill = (x: number, y: number, rotate: number, color: string) => (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 220,
        height: 84,
        borderRadius: 42,
        display: "flex",
        overflow: "hidden",
        transform: `rotate(${rotate}deg)`,
        border: "4px solid #0e1814",
      }}
    >
      <div style={{ width: 110, height: "100%", background: color }} />
      <div style={{ width: 110, height: "100%", background: "#e5f1eb" }} />
    </div>
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: "#060d0a",
        color: "#e5f1eb",
        position: "relative",
        fontFamily: "sans-serif",
      }}
    >
      {pill(760, 90, -24, "#34d399")}
      {pill(880, 300, 18, "#fbbf24")}
      {pill(700, 430, -8, "#fb7185")}
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            background: "#34d399",
            color: "#03140d",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 40,
            fontWeight: 700,
          }}
        >
          Rx
        </div>
        <div style={{ fontSize: 44, fontWeight: 700 }}>RxGuard</div>
      </div>
      <div style={{ marginTop: 36, fontSize: 64, fontWeight: 700, maxWidth: 640, lineHeight: 1.1 }}>
        Know how your medicines interact.
      </div>
      <div style={{ marginTop: 24, fontSize: 28, color: "#9cb2a8", maxWidth: 620 }}>
        Open source · Local-first · Bring your own AI key · Not medical advice
      </div>
    </div>,
    size,
  );
}
