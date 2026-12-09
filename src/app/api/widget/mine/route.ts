import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { pickWidgetVehicleId } from "@/lib/widget/load";

/** Which car the signed-in person's home screen widget should show. The
 * app asks on open (lib/native/home-widget.ts) and hands the answer to
 * the widget, which then fetches that car's details itself. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ vehicleId: null }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const vehicleId = await pickWidgetVehicleId(supabase, user.id).catch((err) => {
    console.error("pickWidgetVehicleId failed:", err);
    return undefined;
  });
  if (vehicleId === undefined) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ vehicleId }, { headers: { "Cache-Control": "no-store" } });
}
