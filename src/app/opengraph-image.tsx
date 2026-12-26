import { ImageResponse } from "next/og";

export const alt = "Weitrade — Global marketplace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#041c49",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              background: "#0761e5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 64,
              fontWeight: 800,
            }}
          >
            w
          </div>
          <div style={{ fontSize: 64, fontWeight: 800 }}>weitrade.</div>
        </div>
        <div style={{ marginTop: 56, fontSize: 80, fontWeight: 800, lineHeight: 1.05 }}>
          Discover shops. Shop your way.
        </div>
        <div style={{ marginTop: 28, fontSize: 32, color: "#bcd4fb" }}>
          Independent shops, local currencies, reviewed sellers.
        </div>
      </div>
    ),
    size,
  );
}
