import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listWidgetVehicleIds } from "@/lib/widget/load";

/** Which cars the signed-in person's home screen widget shows: all of
 * them in flip order (vehicleIds), and the one to start on (vehicleId,
 * the best rated; builds from before flipping only read this). The app
 * asks on open (lib/native/home-widget.ts) and hands the answer to the
 * widget, which then fetches each car's details itself. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ vehicleId: null, vehicleIds: [] }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const vehicleIds = await listWidgetVehicleIds(supabase, user.id).catch((err) => {
    console.error("listWidgetVehicleIds failed:", err);
    return undefined;
  });
  if (vehicleIds === undefined) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ vehicleId: vehicleIds[0] ?? null, vehicleIds }, { headers: { "Cache-Control": "no-store" } });
}
