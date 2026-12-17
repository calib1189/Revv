"use server";

import { createHmac } from "node:crypto";
import { getClientIp } from "@/lib/http/get-client-ip";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { countQuickRateAttempts, recordQuickRateAttempt } from "@/lib/db/quick-rate-attempts";
import { quickRateGate } from "@/lib/rating/quick-rate-limit";
import { buildRatingSummary } from "@/lib/rating/build-summary";
import { rankForScore } from "@/lib/rating/rank";
import { posterSubscores } from "@/lib/posters/snapshot";
import { getRatingProvider } from "@/lib/providers/get-rating-provider";
import { renderTikTokCard } from "@/features/cards/card-art";
import { trackEvent } from "@/lib/analytics/track";
import type { BuildRating } from "@/lib/providers/rating-provider";

const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png"]);

export interface QuickRateResult {
  rating?: BuildRating;
  /** The 9:16 share card (PNG), base64. Missing if it couldn't be drawn. */
  card?: string;
  /** Free ratings this visitor has left today. */
  remaining?: number;
  error?: string;
}

/** The address as a keyed hash, so the attempts table never holds an IP. */
function hashIp(ip: string): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "sorza-quick-rate";
  return createHmac("sha256", key).update(`quick-rate:${ip}`).digest("hex");
}

/**
 * A real SORZA rating for someone without an account (/rate): one photo
 * and what the car is. Nothing about the car is saved; only the attempt,
 * for the daily limits. The photo arrives already shrunk and upright from
 * the browser (features/quick-rate/quick-rate.tsx).
 */
export async function quickRateAction(formData: FormData): Promise<QuickRateResult> {
  const photo = formData.get("photo");
  const car = String(formData.get("car") ?? "").trim().replace(/\s+/g, " ");
  if (!(photo instanceof File) || photo.size === 0) return { error: "Add a photo of your car." };
  if (!PHOTO_TYPES.has(photo.type)) return { error: "That photo type isn't supported. Try a JPEG or PNG." };
  if (photo.size > MAX_PHOTO_BYTES) return { error: "That photo is too large. Try a smaller one." };
  if (car.length < 2) return { error: "Say what the car is, like “2019 Mustang GT”." };
  if (car.length > 60) return { error: "Keep the car's name under 60 characters." };

  const serviceRole = createServiceRoleClient();
  const ipHash = hashIp(await getClientIp());
  let gate;
  try {
    const counts = await countQuickRateAttempts(serviceRole, ipHash);
    gate = quickRateGate(counts.visitor, counts.everyone);
    if (gate.ok) await recordQuickRateAttempt(serviceRole, ipHash);
  } catch (err) {
    // Most likely 0153 isn't applied yet. Fail closed: this gate guards spend.
    console.error("quick rate gate failed (is 0153 applied?):", err);
    return { error: "Rating isn't available right now. Try again later." };
  }
  if (!gate.ok) {
    return {
      error:
        gate.reason === "visitor"
          ? "You've used today's free ratings. Sign up free to rate your car in the app."
          : "So many people are rating right now that we've hit today's limit. Try again tomorrow, or sign up free to rate in the app.",
    };
  }

  const bytes = await photo.arrayBuffer();
  const summary = buildRatingSummary({ year: null, make: car, model: null, trim: null, engine: null, drivetrain: null }, []);
  let rating: BuildRating;
  try {
    rating = await getRatingProvider().rateBuild([{ bytes, mimeType: photo.type }], summary, "car");
  } catch (err) {
    console.error("quickRateAction rating failed:", err);
    return { error: "Couldn't rate that photo right now. Try again in a bit." };
  }

  let card: string | undefined;
  if (!rating.isMock) {
    try {
      const png = await renderTikTokCard(
        {
          carName: car,
          nickname: null,
          username: "",
          score: rating.score,
          tier: rankForScore(rating.score),
          subscores: posterSubscores(rating.subscores),
          ratedAt: new Date().toISOString(),
        },
        `data:${photo.type};base64,${Buffer.from(bytes).toString("base64")}`,
      );
      card = Buffer.from(png).toString("base64");
    } catch (err) {
      console.error("quick rate card failed:", err);
    }
  }

  await trackEvent(serviceRole, null, "quick_rate", { score: rating.score, mock: rating.isMock, source: String(formData.get("source") ?? "") });
  return { rating, card, remaining: gate.remaining };
}
