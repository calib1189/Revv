import { ImageResponse } from "next/og";
import { WORDMARK_DATA_URI } from "@/lib/brand/wordmark";

export const alt = "SORZA: rate your car with AI and climb the leaderboard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card any SORZA link shows when it has none of its own (the home
 * page, profiles, posts, the leaderboard): what the app does, in the
 * words people search for. Cars, crews and battles draw their own. */
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(120% 90% at 85% 0%, #3a0d09 0%, #160606 38%, #0a0a0b 70%)",
          color: "#f4f4f5",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the OG renderer only draws plain <img> */}
        <img src={WORDMARK_DATA_URI} alt="" width={319} height={32} style={{ width: 319, height: 32 }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 88, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>Rate your car with AI.</div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 36, color: "rgba(244,244,245,0.72)" }}>
            Get a build score out of 100 and climb the leaderboard.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 28, color: "rgba(244,244,245,0.8)" }}>
          <div style={{ display: "flex", width: 56, height: 6, borderRadius: 3, background: "#ff4433" }} />
          Free on the App Store and Google Play
        </div>
      </div>
    ),
    size,
  );
}
