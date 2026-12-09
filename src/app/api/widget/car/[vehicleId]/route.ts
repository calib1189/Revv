import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadWidgetCar } from "@/lib/widget/load";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One car for the iPhone home screen widget (ios/App/SorzaWidget),
 * which refreshes itself with no sign-in, so this serves public data
 * only. Cached at the edge for a few minutes: every widget on every
 * phone asks on its own schedule, and a score doesn't need to be fresher
 * than that on a home screen. */
export async function GET(_request: Request, { params }: { params: Promise<{ vehicleId: string }> }) {
  const { vehicleId } = await params;
  if (!UUID.test(vehicleId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const supabase = await createClient();
  const car = await loadWidgetCar(supabase, vehicleId).catch((err) => {
    console.error("loadWidgetCar failed:", err);
    return undefined;
  });
  if (car === undefined) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (car === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

  return NextResponse.json(car, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}
