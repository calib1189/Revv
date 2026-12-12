import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";
import { loadEntryView } from "@/lib/daily/entry-view";
import { coverPhoto } from "@/lib/og/cover-photo";

export const alt = "Vote for my car on SORZA";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card an entrant's vote link shows in a story, a group chat or a
 * forum: their car's photo, "Vote for my car", and the prize. */
export default async function OgImage({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = await params;
  const supabase = await createClient();
  const view = await loadEntryView(supabase, entryId).catch(() => null);
  const photo = view?.entry.photoUrl ? await coverPhoto(view.entry.photoUrl) : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#0a0a0b" }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- the OG renderer only draws plain <img>
          <img
            src={photo}
            alt=""
            width={1200}
            height={630}
            style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }}
          />
        )}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: "flex",
            backgroundImage:
              "linear-gradient(180deg, rgba(10,10,11,0.6) 0%, rgba(10,10,11,0) 32%, rgba(10,10,11,0.25) 55%, rgba(10,10,11,0.94) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", color: "#f4f4f5", fontSize: 34, fontWeight: 700, letterSpacing: 6 }}>
              SORZA
            </div>
            {view?.prize && (
              <div
                style={{
                  display: "flex",
                  padding: "10px 22px",
                  borderRadius: 999,
                  background: "#ff4433",
                  color: "#ffffff",
                  fontSize: 28,
                  fontWeight: 700,
                }}
              >
                {`Winner gets ${view.prize}`}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", maxWidth: 1000 }}>
            <div style={{ display: "flex", color: "#ffffff", fontSize: 84, fontWeight: 700, lineHeight: 1.02 }}>
              Vote for my car
            </div>
            {view && (
              <div style={{ display: "flex", color: "rgba(244,244,245,0.82)", fontSize: 32, marginTop: 14 }}>
                {`@${view.entry.username}${view.entry.vehicleTitle ? ` · ${view.entry.vehicleTitle}` : ""}`}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
