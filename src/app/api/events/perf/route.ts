import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { trackEvent } from "@/lib/analytics/track";
import { cleanPerfSample } from "@/lib/perf/samples";
import type { Json } from "@/lib/supabase/database.types";

/** Smoothness timings from the app (features/perf/perf-probe.tsx), sent
 * with sendBeacon. Signed-in people only, and only the fields
 * cleanPerfSample allows: frame counts, tap-to-screen times, stalls and
 * the phone type. Stored as a "perf_sample" event. */
export async function POST(request: NextRequest) {
  const text = await request.text();
  if (text.length > 8000) return new NextResponse(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const sample = cleanPerfSample(body);
  if (!sample) return new NextResponse(null, { status: 204 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });

  // Plain numbers and strings only (cleanPerfSample), so it's valid JSON;
  // the interface just doesn't carry Json's index signature.
  await trackEvent(supabase, user.id, "perf_sample", sample as unknown as Record<string, Json>);
  return new NextResponse(null, { status: 204 });
}
