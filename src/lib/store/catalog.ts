export type StoreCategory =
  | "name_color"
  | "profile_background"
  | "showcase_frame"
  | "vehicle_name_color"
  | "garage_backdrop"
  | "crew_name_color"
  | "crew_banner"
  | "crew_frame";

export const STORE_CATEGORY_LABELS: Record<StoreCategory, string> = {
  name_color: "Name Color",
  profile_background: "Profile Background",
  showcase_frame: "Showcase Frame",
  vehicle_name_color: "Nameplate Color",
  garage_backdrop: "Garage Backdrop",
  crew_name_color: "Crew Name Color",
  crew_banner: "Crew Banner",
  crew_frame: "Crew Badge Frame",
};

export interface StoreItem {
  id: string;
  category: StoreCategory;
  name: string;
  price: number;
  /** *_name_color categories: a CSS color or gradient applied to text.
   *  *_background/*_banner categories: a CSS `background` value for a
   *  panel. *_frame categories: a className (defined in globals.css)
   *  applied as a ring — the whole effect, animation included, lives in
   *  the class for this category. */
  value: string;
  /** Epic-tier *_name_color / *_background / *_banner items only: an
   *  additional className (defined in globals.css) that layers a moving
   *  background-position animation (or, for Neon, a glow-pulse) on top
   *  of `value`. Kept separate from `value` because `value` alone still
   *  has to work as a plain static color/gradient — this field is the
   *  opt-in for the shimmer. */
  effectClassName?: string;
  /** Reserved for profiles.is_founder — never sold, never shown, never
   *  equippable by anyone else. Checked server-side in
   *  purchaseItemAction and every equip action, not just hidden from
   *  the UI: listStoreItemsByCategory's own filtering is the normal
   *  path, but a request naming the id directly still has to be
   *  rejected the same way an under-priced purchase would be. */
  founderOnly?: boolean;
  /** Earned, never sold: only found in streak chests (lib/streak/chest.ts).
   * Shown in the shop so people know it exists and how to get it, but
   * purchaseItemAction refuses it, and equipping still needs it owned
   * like anything else. */
  streakOnly?: boolean;
}

/** A fixed, code-defined catalog — same relationship to
 * store_items_owned that the achievement catalog has to
 * user_achievements: a real, permanent list, not a database table.
 * Prices are looked up from here server-side (features/store/actions.ts),
 * never trusted from the client, so there's no way to buy an item for
 * less than its real price no matter what a request claims. */
const PROFILE_ITEMS: StoreItem[] = [
  // ---- Name colors ----
  // Every stop has to read on a near-black header: gradients shimmer
  // each stop across the letters, so one dark stop makes the name
  // vanish mid-sweep. Darkest stops sit around #8b5cf6/#ef4444
  // brightness, never navy, forest or near-black.
  // The solid colors are lit like paint on a panel: a bright top edge
  // falling into the base color, so even the 50-point ones read as
  // metallic rather than flat type.
  { id: "name_ice", category: "name_color", name: "Ice Blue", price: 200, value: "linear-gradient(180deg, #e0f4ff, #7dd3fc 45%, #38bdf8)" },
  { id: "name_emerald", category: "name_color", name: "Emerald", price: 200, value: "linear-gradient(180deg, #d1fae5, #4ade80 45%, #22c55e)" },
  { id: "name_violet", category: "name_color", name: "Violet", price: 300, value: "linear-gradient(180deg, #ede9fe, #c4b5fd 45%, #a78bfa)" },
  { id: "name_gold", category: "name_color", name: "Gold", price: 400, value: "linear-gradient(180deg, #fff3c4, #fcd34d 40%, #f59e0b 78%, #fbbf24)" },
  { id: "name_pink", category: "name_color", name: "Hot Pink", price: 400, value: "linear-gradient(180deg, #fde2f1, #f9a8d4 45%, #f472b6)" },
  {
    id: "name_chrome",
    category: "name_color",
    name: "Chrome",
    price: 600,
    value: "linear-gradient(120deg, #e4e4e7, #fafafa, #a1a1aa, #f4f4f5)",
  },
  {
    id: "name_royal",
    category: "name_color",
    name: "Royal",
    price: 640,
    value: "linear-gradient(120deg, #4f6fe0, #fbbf24, #4f6fe0)",
  },
  {
    id: "name_titanium",
    category: "name_color",
    name: "Titanium",
    price: 880,
    value:
      "linear-gradient(90deg, #8b8b94, #c4c4cc, #f4f4f5, #a1a1aa, #8b8b94, #c4c4cc, #8b8b94)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_toxic",
    category: "name_color",
    name: "Toxic",
    price: 800,
    value: "linear-gradient(90deg, #22c55e, #a3e635, #4ade80, #a3e635, #22c55e)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_inferno",
    category: "name_color",
    name: "Inferno",
    price: 960,
    value: "linear-gradient(90deg, #ef4444, #f97316, #fbbf24, #f97316, #ef4444)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_holographic",
    category: "name_color",
    name: "Holographic",
    price: 1520,
    value:
      "linear-gradient(90deg, #f472b6, #a78bfa, #38bdf8, #4ade80, #fbbf24, #f472b6, #a78bfa)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_carbon",
    category: "name_color",
    name: "Carbon Fiber",
    price: 560,
    // Same layered-weave technique as bg_carbon and frame_carbon, just a
    // tighter period so the weave still reads at text size.
    value:
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.3) 0px, rgba(0,0,0,0.3) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(45deg, #a1a1aa 0px, #a1a1aa 3px, #63636b 3px, #63636b 6px)",
  },
  {
    id: "name_bronze",
    category: "name_color",
    name: "Bronze",
    price: 280,
    value: "linear-gradient(120deg, #b07a45, #c98a52, #e8b989, #c98a52, #b07a45)",
  },
  {
    id: "name_neon",
    category: "name_color",
    name: "Neon",
    price: 360,
    value: "#22d3ee",
    effectClassName: "text-neon-pulse",
  },
  {
    id: "name_cosmic",
    category: "name_color",
    name: "Cosmic",
    price: 800,
    value: "linear-gradient(90deg, #8b5cf6, #a78bfa, #e9d5ff, #a78bfa, #8b5cf6, #c4b5fd, #8b5cf6)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_aurora",
    category: "name_color",
    name: "Aurora",
    price: 1120,
    value: "linear-gradient(90deg, #0f766e, #22d3ee, #4ade80, #22d3ee, #0f766e)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_diamond",
    category: "name_color",
    name: "Diamond",
    price: 1680,
    value:
      "linear-gradient(90deg, #6bc4ea, #ffffff, #bff4ff, #7dd3fc, #ffffff, #a5f3fc, #ffffff, #6bc4ea)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_legendary",
    category: "name_color",
    name: "Legendary",
    price: 2200,
    value: "linear-gradient(90deg, #f59e0b, #fbbf24, #ef4444, #d946ef, #f59e0b, #fbbf24)",
    effectClassName: "text-shimmer-anim",
  },
  { id: "name_ruby", category: "name_color", name: "Ruby", price: 440, value: "linear-gradient(180deg, #ff9ab8, #ff3d78 45%, #e0115f)" },
  // ---- Car-culture name colors ----
  {
    id: "name_redline",
    category: "name_color",
    name: "Redline",
    price: 480,
    // Brake-light red that kicks twice every few seconds, like a motor
    // bouncing off the rev limiter.
    value: "#ff3b30",
    effectClassName: "text-redline-glow",
  },
  {
    id: "name_candy",
    category: "name_color",
    name: "Candy Apple",
    price: 520,
    // Deep candy red with a bright flake catching the light as it passes.
    value: "linear-gradient(90deg, #f43f5e, #ff6b81, #ffd1d9, #ff6b81, #f43f5e, #fb7185, #f43f5e)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_pearl",
    category: "name_color",
    name: "Pearl White",
    price: 720,
    // Tri-coat pearl: white with pink, mint and blue hiding in the flake.
    value: "linear-gradient(90deg, #f4f4f5, #fce7f3, #ffffff, #d1fae5, #f4f4f5, #dbeafe, #ffffff, #f4f4f5)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_nitrous",
    category: "name_color",
    name: "Nitrous",
    price: 960,
    // The blue-white of a purge cloud.
    value: "linear-gradient(90deg, #60a5fa, #93c5fd, #e0f2fe, #ffffff, #93c5fd, #3b82f6, #60a5fa)",
    effectClassName: "text-shimmer-anim",
  },
  {
    id: "name_chameleon",
    category: "name_color",
    name: "Chameleon",
    price: 1280,
    // Color-flip paint: purple to teal to gold depending on the angle,
    // swinging back and forth instead of looping one way.
    value: "linear-gradient(90deg, #a78bfa, #818cf8, #22d3ee, #34d399, #fcd34d, #34d399, #22d3ee, #818cf8, #a78bfa)",
    effectClassName: "text-flip-anim",
  },
  {
    id: "name_founder",
    category: "name_color",
    name: "Founder",
    price: 0,
    // No black stops: the shimmer sweeps every stop across the letters,
    // and a black one made the name vanish on dark and red headers.
    value: "linear-gradient(90deg, #ff4433, #ff8a3d, #fbbf24, #ffe4a8, #fbbf24, #ff8a3d, #ff4433)",
    effectClassName: "text-shimmer-anim",
    founderOnly: true,
  },

  // ---- Profile backgrounds ----
  {
    id: "bg_midnight",
    category: "profile_background",
    name: "Midnight",
    price: 240,
    // A cold glow off one corner, like a streetlight over a lot at 2am.
    value:
      "radial-gradient(110% 80% at 85% 0%, rgba(99,102,241,0.38), transparent 60%), radial-gradient(70% 60% at 0% 30%, rgba(56,189,248,0.14), transparent 70%), linear-gradient(160deg, #0b1023, #1e1b4b)",
  },
  {
    id: "bg_sunset",
    category: "profile_background",
    name: "Sunset",
    price: 360,
    // Golden hour: a low sun burning through dusk, high in the panel
    // since profile backgrounds fade out toward the bottom.
    value:
      "radial-gradient(70% 55% at 70% 30%, rgba(253,186,116,0.6), transparent 70%), linear-gradient(180deg, #2a0f2e, #7c1d3f 45%, #c2410c 85%, #9a3412)",
  },
  {
    id: "bg_racing",
    category: "profile_background",
    name: "Racing Stripes",
    price: 480,
    // Two thick vertical stripes down the middle — classic Shelby/GT
    // livery — rather than the old thin repeating diagonal pattern.
    value:
      "linear-gradient(90deg, #18181b 0%, #18181b 40%, #ff4433 40%, #ff4433 48%, #18181b 48%, #18181b 52%, #ff4433 52%, #ff4433 60%, #18181b 60%, #18181b 100%)",
  },
  {
    id: "bg_carbon",
    category: "profile_background",
    name: "Carbon Fiber",
    price: 600,
    // Three layered diagonal gradients (a light sheen, a dark cross-hatch,
    // and the base weave) rather than one flat diagonal stripe — reads as
    // an actual woven twill instead of a candy-cane pattern.
    value:
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 8px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.55) 0px, rgba(0,0,0,0.55) 4px, transparent 4px, transparent 8px), repeating-linear-gradient(45deg, #26262a 0px, #26262a 4px, #131315 4px, #131315 8px)",
  },
  {
    id: "bg_cosmic",
    category: "profile_background",
    name: "Cosmic",
    price: 1000,
    // Scattered stars over the nebula, so it reads as space, not a purple wash.
    value:
      "radial-gradient(1.5px 1.5px at 12% 18%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 28% 42%, #e9d5ff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 46% 12%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 63% 34%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 81% 20%, #f5f3ff 50%, transparent 51%), radial-gradient(1px 1px at 90% 48%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 8% 58%, #c4b5fd 50%, transparent 51%), radial-gradient(1.5px 1.5px at 37% 66%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 72% 62%, #fff 50%, transparent 51%), linear-gradient(160deg, #2e1065, #7c3aed, #4c1d95, #0a0a0b)",
  },
  {
    id: "bg_velocity",
    category: "profile_background",
    name: "Velocity",
    price: 880,
    // Night traffic at speed: headlights, orange marker lights and
    // taillights stretched into long thin streaks, each row at its own
    // pace (bg-velocity-anim sizes and pans the three streak layers).
    value:
      "radial-gradient(46% 4% at 50% 50%, rgba(255,236,210,0.9), transparent), radial-gradient(42% 5% at 50% 50%, rgba(255,146,40,0.75), transparent), radial-gradient(40% 4% at 50% 50%, rgba(255,58,48,0.7), transparent), radial-gradient(90% 40% at 50% 28%, rgba(255,130,30,0.14), transparent 70%), linear-gradient(180deg, #0b0b0e, #16141a 55%, #0a0a0c)",
    effectClassName: "bg-velocity-anim",
  },
  {
    id: "bg_chrome_flow",
    category: "profile_background",
    name: "Chrome Flow",
    price: 1040,
    // Exactly 90deg (perfectly horizontal), not an angle — bg-chrome-flow-anim
    // seamlessly tiles by panning background-position on the X axis alone;
    // any angled gradient varies by Y too, so wrapping the pan produces a
    // visible diagonal seam where the loop restarts. Horizontal is the only
    // angle this specific animation technique can loop with no seam at all.
    value: "linear-gradient(90deg, #18181b, #71717a, #f4f4f5, #71717a, #18181b, #a1a1aa, #18181b)",
    effectClassName: "bg-chrome-flow-anim",
  },
  {
    id: "bg_inferno",
    category: "profile_background",
    name: "Inferno",
    price: 1120,
    value: "linear-gradient(200deg, #1c0a00, #7f1d1d, #f97316, #fbbf24, #7f1d1d, #1c0a00)",
    effectClassName: "bg-inferno-anim",
  },
  {
    id: "bg_aurora",
    category: "profile_background",
    name: "Aurora",
    price: 1280,
    value:
      "linear-gradient(120deg, #041016, #0f766e, #22d3ee, #4ade80, #0f766e, #041016, #7c3aed)",
    effectClassName: "bg-aurora-anim",
  },
  {
    id: "bg_galaxy",
    category: "profile_background",
    name: "Galaxy",
    price: 1520,
    value:
      "conic-gradient(from var(--rank-angle, 0deg) at 50% 50%, #0a0a1f, #2e1065, #7c3aed, #1e3a8a, #0a0a1f, #4c1d95, #0a0a1f)",
    effectClassName: "bg-galaxy-anim",
  },
  {
    id: "bg_bronze",
    category: "profile_background",
    name: "Bronze",
    price: 520,
    value: "linear-gradient(160deg, #2b1a0d, #7c4a1e, #c98a52, #3a2412)",
  },
  {
    id: "bg_gold",
    category: "profile_background",
    name: "Gold",
    price: 600,
    value: "linear-gradient(160deg, #3a2c05, #b8860b, #fbbf24, #fff4c2, #b8860b)",
  },
  {
    id: "bg_neon",
    category: "profile_background",
    name: "Neon",
    price: 760,
    // A lit tube across the top, glowing onto dark tile.
    value:
      "linear-gradient(180deg, transparent 21%, rgba(165,243,252,0.95) 21.6%, rgba(34,211,238,0.9) 22.4%, transparent 23%), radial-gradient(80% 28% at 50% 22%, rgba(34,211,238,0.35), transparent 70%), linear-gradient(160deg, #041016, #0e2a30, #041016)",
    effectClassName: "bg-neon-pulse",
  },
  {
    id: "bg_toxic",
    category: "profile_background",
    name: "Toxic",
    price: 920,
    value: "linear-gradient(160deg, #052e16, #14532d, #a3e635, #4ade80, #14532d, #052e16)",
    effectClassName: "bg-inferno-anim",
  },
  {
    id: "bg_titanium",
    category: "profile_background",
    name: "Titanium",
    price: 1000,
    // Heat-blued titanium (the anodized tint on a titanium exhaust tip)
    // instead of plain brushed-metal grays — a lot more premium and a
    // direct, recognizable car-culture reference, not just a flat gray
    // sweep.
    // 90deg exactly (see bg_chrome_flow's comment) so the pan loop has no seam.
    value:
      "linear-gradient(90deg, #14161c, #3c4656, #6b5b95, #93a8c2, #6b5b95, #3c4656, #14161c)",
    effectClassName: "bg-chrome-flow-anim",
  },
  {
    id: "bg_diamond",
    category: "profile_background",
    name: "Diamond",
    price: 1680,
    // Pure #ffffff at the peak used to sweep across as a stark white
    // flash against the dark UI — replaced with a pale ice-blue so the
    // highlight still reads as a sparkle without blowing out.
    // 90deg exactly (see bg_chrome_flow's comment) so the pan loop has no seam.
    value: "linear-gradient(90deg, #0a1520, #2a6f8f, #a8e6f5, #e4faff, #a8e6f5, #2a6f8f, #0a1520)",
    effectClassName: "bg-chrome-flow-anim",
  },
  {
    id: "bg_ruby",
    category: "profile_background",
    name: "Ruby",
    price: 1920,
    // Near-black bookends swelling into a saturated, almost-neon red
    // core — the gemstone's own glint, not a flat red wash. Positioned
    // just above Diamond in price, matching Ruby's own spot one rung
    // above Diamond on the rank ladder (lib/rating/rank.ts).
    value: "linear-gradient(150deg, #1a0004, #5c0014, #ff0a2e, #ff4d6d, #ff0a2e, #5c0014, #1a0004)",
    effectClassName: "bg-ruby-anim",
  },
  {
    id: "bg_legendary",
    category: "profile_background",
    name: "Legendary",
    price: 2200,
    value: "linear-gradient(150deg, #1c0a00, #451a03, #fbbf24, #ef4444, #a21caf, #1c0a00)",
    effectClassName: "bg-inferno-anim",
  },
  // ---- Car-culture backgrounds ----
  {
    id: "bg_checkered",
    category: "profile_background",
    name: "Checkered Flag",
    price: 440,
    // Muted checks rather than black and white, so a name still reads on top.
    value:
      "linear-gradient(180deg, rgba(10,10,11,0) 0%, rgba(10,10,11,0.75) 100%), repeating-conic-gradient(#3f3f46 0 25%, #141416 0 50%)",
    effectClassName: "bg-checker",
  },
  {
    id: "bg_track_day",
    category: "profile_background",
    name: "Track Day",
    price: 560,
    // Trackside: grass, a red-and-white kerb crossing at an angle, the
    // white edge line and grainy asphalt (bg-kerb sizes the grain).
    value:
      "radial-gradient(rgba(255,255,255,0.06) 0.6px, transparent 1px), linear-gradient(174deg, transparent 0 40%, rgba(0,0,0,0.28) 47%, transparent 54%), linear-gradient(174deg, transparent 0 25.5%, rgba(244,244,245,0.9) 25.5% 26.6%, transparent 26.6%), linear-gradient(174deg, transparent 0 22%, #1d1d20 22%), linear-gradient(174deg, transparent 0 13.6%, rgba(255,255,255,0.35) 13.6% 14.4%, transparent 14.4% 20.6%, rgba(0,0,0,0.35) 20.6% 22%), linear-gradient(174deg, #12301e 0 13.6%, transparent 13.6%), repeating-linear-gradient(84deg, #e0291f 0 26px, #f4f4f5 26px 52px)",
    effectClassName: "bg-kerb",
  },
  {
    id: "bg_redline",
    category: "profile_background",
    name: "Redline",
    price: 720,
    // A tach face: the tick arc with its red zone, and the needle
    // (bg-redline-anim sweeps it through --rl-a, bouncing off the limiter;
    // without it, it rests in the red).
    value:
      "radial-gradient(circle at 50% 86%, transparent 0 52%, #0c0a0a 52.4%), radial-gradient(34% 28% at 78% 30%, rgba(255,40,40,0.28), transparent 70%), radial-gradient(circle at 50% 86%, #71717a 0 1.4%, #18181b 1.6% 2.8%, transparent 3%), conic-gradient(from var(--rl-a, 52deg) at 50% 86%, transparent 0deg 359deg, #ff3b30 359deg 360deg), conic-gradient(from var(--rl-a, 52deg) at 50% 86%, #ff3b30 0deg 0.4deg, transparent 0.4deg 360deg), radial-gradient(circle at 50% 86%, #0f0c0c 0 44%, transparent 44.3%), repeating-conic-gradient(from -84deg at 50% 86%, rgba(255,255,255,0.7) 0deg 0.8deg, transparent 0.8deg 12deg), repeating-conic-gradient(from -84deg at 50% 86%, rgba(255,255,255,0.28) 0deg 0.5deg, transparent 0.5deg 3deg), conic-gradient(from 0deg at 50% 86%, transparent 0deg 48deg, rgba(255,48,40,0.8) 48deg 84deg, transparent 84deg 360deg), radial-gradient(circle at 50% 86%, #1f1415, #0c0a0a 60%)",
    effectClassName: "bg-redline-anim",
  },
  {
    id: "bg_candy",
    category: "profile_background",
    name: "Candy Apple",
    price: 680,
    // Candy red over metal flake, with a slow highlight rolling across.
    value:
      "linear-gradient(100deg, transparent 35%, rgba(255,255,255,0.18) 50%, transparent 65%), radial-gradient(rgba(255,220,226,0.14) 0.5px, transparent 0.9px), radial-gradient(rgba(255,255,255,0.1) 0.5px, transparent 0.9px), linear-gradient(155deg, #2a0007, #8a0018, #d1102b, #8a0018, #2a0007)",
    effectClassName: "bg-candy-anim",
  },
  {
    id: "bg_night_meet",
    category: "profile_background",
    name: "Night Meet",
    price: 840,
    // A lot after dark: two sodium lamps throwing their cones down, their
    // pools on the asphalt, a pair of taillights and a pair of headlights
    // across the lot.
    value:
      "radial-gradient(circle at 24% 12%, #fff4dc 0 2px, rgba(255,196,120,0.7) 3px, transparent 14px), radial-gradient(circle at 76% 9%, #fff4dc 0 2px, rgba(255,196,120,0.7) 3px, transparent 14px), conic-gradient(from 158deg at 24% 12%, transparent 0deg, rgba(255,186,100,0.2) 10deg 34deg, transparent 44deg), conic-gradient(from 158deg at 76% 9%, transparent 0deg, rgba(255,186,100,0.18) 10deg 34deg, transparent 44deg), radial-gradient(18% 8% at 24% 64%, rgba(255,186,100,0.24), transparent 70%), radial-gradient(18% 8% at 76% 62%, rgba(255,186,100,0.2), transparent 70%), radial-gradient(circle at 38% 50%, rgba(255,48,48,0.95) 0 1.5px, transparent 4px), radial-gradient(circle at 42% 50%, rgba(255,48,48,0.95) 0 1.5px, transparent 4px), radial-gradient(circle at 60% 48%, rgba(186,220,255,0.95) 0 1.5px, transparent 5px), radial-gradient(circle at 65% 48%, rgba(186,220,255,0.95) 0 1.5px, transparent 5px), linear-gradient(180deg, #06070c, #0d0f18 50%, #121019)",
    effectClassName: "bg-nightmeet-anim",
  },
  {
    id: "bg_tunnel",
    category: "profile_background",
    name: "Tunnel Run",
    price: 1040,
    // Flat out through a tunnel, seen head on: the light strips running
    // into the bright exit, the ribs rushing past (bg-tunnel-anim moves
    // them through --tun-r; without it they hold still).
    value:
      "radial-gradient(circle at 50% 38%, #fff3dc 0 1%, rgba(255,190,100,0.6) 3%, transparent 12%), radial-gradient(circle at 50% 38%, #0b0806 0 5%, transparent 22%), repeating-radial-gradient(circle at 50% 38%, transparent 0 var(--tun-r, 0px), rgba(255,172,72,0.09) var(--tun-r, 0px) calc(var(--tun-r, 0px) + 3px), transparent calc(var(--tun-r, 0px) + 3px) 44px), conic-gradient(from 0deg at 50% 38%, transparent 0deg 30deg, rgba(255,196,110,0.75) 30deg 31.4deg, transparent 31.4deg 56deg, rgba(255,176,80,0.45) 56deg 57deg, transparent 57deg 170deg, rgba(255,255,255,0.22) 170deg 170.8deg, transparent 170.8deg 189.2deg, rgba(255,255,255,0.22) 189.2deg 190deg, transparent 190deg 303deg, rgba(255,176,80,0.45) 303deg 304deg, transparent 304deg 328.6deg, rgba(255,196,110,0.75) 328.6deg 330deg, transparent 330deg 360deg), linear-gradient(180deg, transparent 0 46%, rgba(4,3,3,0.55) 60%), radial-gradient(circle at 50% 38%, #4a2c10, #1c1108 34%, #070504 78%)",
    effectClassName: "bg-tunnel-anim",
  },
  {
    id: "bg_nitrous",
    category: "profile_background",
    name: "Nitrous",
    price: 1160,
    // A blue purge blasting in from the left, streaks and all.
    value:
      "radial-gradient(50% 7% at 50% 50%, rgba(219,234,254,0.55), transparent), radial-gradient(50% 5% at 50% 50%, rgba(191,219,254,0.4), transparent), radial-gradient(60% 45% at 0% 35%, rgba(224,242,254,0.55), transparent 70%), radial-gradient(120% 75% at 0% 35%, rgba(59,130,246,0.6), transparent 65%), linear-gradient(160deg, #020617, #0b1e4a 55%, #020617)",
    effectClassName: "bg-nitrous-anim",
  },
  {
    id: "bg_chameleon",
    category: "profile_background",
    name: "Chameleon",
    price: 1440,
    value: "linear-gradient(120deg, #12061f, #6d28d9, #2563eb, #0891b2, #10b981, #0891b2, #2563eb, #6d28d9, #12061f)",
    effectClassName: "bg-flip-anim",
  },
  {
    id: "bg_founder",
    category: "profile_background",
    name: "Founder",
    price: 0,
    // 90deg exactly (see bg_chrome_flow's comment) so the pan loop has no seam.
    value: "linear-gradient(90deg, #050505, #1a0000, #450a0a, #1a0000, #050505)",
    effectClassName: "bg-chrome-flow-anim",
    founderOnly: true,
  },

  // ---- Showcase frames ----
  { id: "frame_bronze", category: "showcase_frame", name: "Bronze Ring", price: 160, value: "frame-bronze-ring" },
  { id: "frame_neon", category: "showcase_frame", name: "Neon Ring", price: 400, value: "frame-neon-ring" },
  { id: "frame_gold", category: "showcase_frame", name: "Gold Ring", price: 560, value: "frame-gold-ring" },
  { id: "frame_inferno", category: "showcase_frame", name: "Inferno Ring", price: 880, value: "frame-inferno-ring" },
  { id: "frame_prism", category: "showcase_frame", name: "Prism Ring", price: 1200, value: "frame-prism-ring" },
  { id: "frame_aurora", category: "showcase_frame", name: "Aurora Ring", price: 1360, value: "frame-aurora-ring" },
  { id: "frame_diamond", category: "showcase_frame", name: "Diamond Ring", price: 1680, value: "frame-diamond-ring" },
  {
    id: "frame_legendary",
    category: "showcase_frame",
    name: "Legendary Ring",
    price: 2200,
    value: "frame-legendary-ring",
  },
  { id: "frame_carbon", category: "showcase_frame", name: "Carbon Ring", price: 360, value: "frame-carbon-ring" },
  { id: "frame_toxic", category: "showcase_frame", name: "Toxic Ring", price: 920, value: "frame-toxic-ring" },
  {
    id: "frame_titanium",
    category: "showcase_frame",
    name: "Titanium Ring",
    price: 720,
    value: "frame-titanium-ring",
  },
  { id: "frame_cosmic", category: "showcase_frame", name: "Cosmic Ring", price: 720, value: "frame-cosmic-ring" },
  { id: "frame_checkered", category: "showcase_frame", name: "Checkered Ring", price: 480, value: "frame-checkered-ring" },
  { id: "frame_candy", category: "showcase_frame", name: "Candy Ring", price: 600, value: "frame-candy-ring" },
  { id: "frame_redline", category: "showcase_frame", name: "Redline Ring", price: 960, value: "frame-redline-ring" },
  { id: "frame_nitrous", category: "showcase_frame", name: "Nitrous Ring", price: 1120, value: "frame-nitrous-ring" },
  { id: "frame_chameleon", category: "showcase_frame", name: "Chameleon Ring", price: 1440, value: "frame-chameleon-ring" },
  {
    id: "frame_founder",
    category: "showcase_frame",
    name: "Founder Ring",
    price: 0,
    value: "frame-founder-ring",
    founderOnly: true,
  },
];

const PROFILE_ITEM_BY_ID = new Map(PROFILE_ITEMS.map((item) => [item.id, item]));

/** Re-packages an existing profile-scope item's visual (value +
 * effectClassName + founderOnly) under a new id/category for the
 * garage and crew shops — same look, same exclusivity, different slot.
 * Keeps the CSS/gradients defined exactly once above instead of
 * re-typing every color string per shop; throws at module load (not
 * silently) if a theme id is ever wrong, since that's a real bug in
 * this file, not user input. */
function deriveItem(sourceId: string, newId: string, category: StoreCategory): StoreItem {
  const source = PROFILE_ITEM_BY_ID.get(sourceId);
  if (!source) throw new Error(`lib/store/catalog: unknown source item "${sourceId}"`);
  return {
    id: newId,
    category,
    name: source.name,
    price: source.price,
    value: source.value,
    effectClassName: source.effectClassName,
    founderOnly: source.founderOnly,
  };
}

/** Every theme below has a complete name/background/frame trio already
 * built for the profile shop — reused as-is (same colors, same
 * animations) for the garage and crew shops rather than inventing a
 * second wardrobe of colors. Pattern-only profile items (Midnight,
 * Sunset, Racing Stripes, Velocity, Chrome, Royal, Ice/Emerald/Violet/
 * Pink, Holographic, Prism, Pearl White, Checkered Flag, Track Day,
 * Night Meet, Tunnel Run) don't have a full trio and are deliberately
 * left as profile-only. */
const MATERIAL_THEMES = [
  "carbon",
  "bronze",
  "gold",
  "neon",
  "toxic",
  "titanium",
  "cosmic",
  "aurora",
  "diamond",
  "legendary",
  "inferno",
  "redline",
  "candy",
  "nitrous",
  "chameleon",
  "founder",
] as const;

const GARAGE_ITEMS: StoreItem[] = [
  ...MATERIAL_THEMES.flatMap((theme) => [
    deriveItem(`name_${theme}`, `vname_${theme}`, "vehicle_name_color"),
    deriveItem(`bg_${theme}`, `gbackdrop_${theme}`, "garage_backdrop"),
  ]),
  // Ruby only ever had a name color (NAME_COLOR_ONLY_THEMES below) —
  // this is its garage backdrop, added on its own rather than promoting
  // ruby into MATERIAL_THEMES, since that loop also derives a crew_frame
  // from frame_ruby, which doesn't exist and isn't part of this ask.
  deriveItem("bg_ruby", "gbackdrop_ruby", "garage_backdrop"),
];

const CREW_ITEMS: StoreItem[] = MATERIAL_THEMES.flatMap((theme) => [
  deriveItem(`name_${theme}`, `cname_${theme}`, "crew_name_color"),
  deriveItem(`bg_${theme}`, `cbanner_${theme}`, "crew_banner"),
  deriveItem(`frame_${theme}`, `cframe_${theme}`, "crew_frame"),
]);

/** Themes that only need the name-color slot everywhere (no matching
 * background/frame requested) — same deriveItem reuse as
 * MATERIAL_THEMES, just for the one category instead of a full trio. */
const NAME_COLOR_ONLY_THEMES = ["ruby"] as const;

const NAME_COLOR_ONLY_ITEMS: StoreItem[] = NAME_COLOR_ONLY_THEMES.flatMap((theme) => [
  deriveItem(`name_${theme}`, `vname_${theme}`, "vehicle_name_color"),
  deriveItem(`name_${theme}`, `cname_${theme}`, "crew_name_color"),
]);

/** Found only in streak chests, never sold (streakOnly). Which chest
 * tier each turns up in lives with the chest (lib/streak/chest.ts); a
 * blue-flame theme runs through them so they read as one set. */
const STREAK_ITEMS: StoreItem[] = [
  {
    id: "name_afterburner",
    category: "name_color",
    name: "Afterburner",
    price: 0,
    // A blue flame: hottest at the white core. Every stop stays bright
    // enough to read on a near-black header mid-shimmer.
    value: "linear-gradient(90deg, #4f8bff, #7cc4ff, #e8f6ff, #7cc4ff, #8b7bff, #4f8bff)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "name_supernova",
    category: "name_color",
    name: "Supernova",
    price: 0,
    // The rarest thing in a chest: a white-hot core flaring through
    // magenta, violet and cyan, swinging back and forth.
    value: "linear-gradient(90deg, #67e8f9, #a78bfa, #f472b6, #fff1f9, #f472b6, #a78bfa, #67e8f9)",
    effectClassName: "text-flip-anim",
    streakOnly: true,
  },
  {
    id: "bg_burnout",
    category: "profile_background",
    name: "Burnout",
    price: 0,
    // Tire smoke hanging in the air, lit red by tail lights behind it.
    value:
      "radial-gradient(90% 60% at 20% 10%, rgba(229,231,235,0.16), transparent 65%), radial-gradient(70% 50% at 85% 25%, rgba(239,68,68,0.32), transparent 70%), linear-gradient(170deg, #1c1c20, #0e0e11)",
    streakOnly: true,
  },
  {
    id: "bg_blue_flame",
    category: "profile_background",
    name: "Blue Flame",
    price: 0,
    // A flame straight out of an exhaust tip, high in the panel since
    // profile backgrounds fade toward the bottom.
    value:
      "radial-gradient(45% 40% at 50% 18%, rgba(240,249,255,0.55), transparent 70%), radial-gradient(70% 60% at 50% 22%, rgba(59,130,246,0.55), transparent 72%), radial-gradient(110% 80% at 50% 30%, rgba(79,70,229,0.35), transparent 75%), linear-gradient(180deg, #050816, #0b1230)",
    streakOnly: true,
  },
  { id: "frame_streak", category: "showcase_frame", name: "Streak Ring", price: 0, value: "frame-streak-ring", streakOnly: true },
  {
    id: "frame_afterburner",
    category: "showcase_frame",
    name: "Afterburner Ring",
    price: 0,
    value: "frame-afterburner-ring",
    streakOnly: true,
  },

  // ---- Second chest set (Dec 2026): car culture after dark ----
  {
    id: "name_tail_light",
    category: "name_color",
    name: "Tail Light",
    price: 0,
    // LED tail lights at night: red, flaring to a hot pink-white.
    value: "linear-gradient(90deg, #ef4444, #f87171, #ffe4e6, #f87171, #ef4444)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "name_dash_glow",
    category: "name_color",
    name: "Dash Glow",
    price: 0,
    // Old-school amber gauges in the dark.
    value: "linear-gradient(180deg, #fff1c7, #fbbf24 45%, #f97316)",
    streakOnly: true,
  },
  {
    id: "bg_night_run",
    category: "profile_background",
    name: "Night Run",
    price: 0,
    // Streetlights streaking past on an empty highway after midnight.
    value:
      "linear-gradient(100deg, transparent 30%, rgba(251,191,36,0.20) 31%, transparent 33%, transparent 55%, rgba(251,191,36,0.14) 56%, transparent 58%), radial-gradient(80% 55% at 75% 15%, rgba(56,189,248,0.22), transparent 70%), linear-gradient(180deg, #070b18, #0d1324)",
    streakOnly: true,
  },
  { id: "frame_ember", category: "showcase_frame", name: "Ember Ring", price: 0, value: "frame-ember-ring", streakOnly: true },
  {
    id: "name_burnt_titanium",
    category: "name_color",
    name: "Burnt Titanium",
    price: 0,
    // A heat-tinted titanium exhaust tip: gold into violet into blue.
    value: "linear-gradient(90deg, #fcd34d, #c084fc, #818cf8, #60a5fa, #c084fc, #fcd34d)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "bg_first_light",
    category: "profile_background",
    name: "First Light",
    price: 0,
    // Dawn over the road, for showing up every morning.
    value:
      "radial-gradient(70% 45% at 50% 0%, rgba(253,186,116,0.45), transparent 70%), radial-gradient(100% 70% at 50% 10%, rgba(244,114,182,0.25), transparent 75%), linear-gradient(180deg, #1e1b3a, #0b0b16)",
    streakOnly: true,
  },
  {
    id: "frame_burnt_titanium",
    category: "showcase_frame",
    name: "Burnt Titanium Ring",
    price: 0,
    value: "frame-burnt-titanium-ring",
    streakOnly: true,
  },
  {
    id: "bg_supernova",
    category: "profile_background",
    name: "Supernova",
    price: 0,
    // Goes with the Supernova name: a white-hot burst through magenta,
    // violet and cyan.
    value:
      "radial-gradient(35% 30% at 50% 20%, rgba(255,241,249,0.55), transparent 70%), radial-gradient(60% 50% at 35% 25%, rgba(244,114,182,0.40), transparent 72%), radial-gradient(60% 50% at 68% 28%, rgba(103,232,249,0.32), transparent 72%), radial-gradient(120% 90% at 50% 30%, rgba(139,92,246,0.35), transparent 78%), linear-gradient(180deg, #0a0614, #120a24)",
    streakOnly: true,
  },
  {
    id: "frame_supernova",
    category: "showcase_frame",
    name: "Supernova Ring",
    price: 0,
    value: "frame-supernova-ring",
    streakOnly: true,
  },

  // ---- Third chest set (Dec 2026): paint and pit lane ----
  // Rare
  {
    id: "name_brake_glow",
    category: "name_color",
    name: "Brake Glow",
    price: 0,
    // A rotor after a hard stop: cherry red heating to orange and a
    // yellow-white core.
    value: "linear-gradient(90deg, #f43f5e, #fb923c, #fef3c7, #fb923c, #f43f5e)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "name_nardo",
    category: "name_color",
    name: "Nardo Grey",
    price: 0,
    // The flat, chalky grey every build ends up in, lit like paint.
    value: "linear-gradient(180deg, #f4f4f5, #c3c5c9 45%, #a3a6ab)",
    streakOnly: true,
  },
  {
    id: "name_racing_green",
    category: "name_color",
    name: "Racing Green",
    price: 0,
    // Classic racing green, brightened so it still reads on black.
    value: "linear-gradient(180deg, #d1fae5, #34d399 45%, #10b981)",
    streakOnly: true,
  },
  {
    id: "name_heat_shield",
    category: "name_color",
    name: "Heat Shield",
    price: 0,
    // Crinkled gold foil from under the hood, catching the light.
    value: "linear-gradient(90deg, #d4a017, #fde68a, #fffbeb, #fcd34d, #d4a017)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "bg_satin_black",
    category: "profile_background",
    name: "Satin Black",
    price: 0,
    // A satin-wrapped panel: near-black with one soft band of sheen.
    value: "linear-gradient(160deg, #0b0b0d 0%, #18191c 36%, #2a2c31 46%, #18191c 56%, #0b0b0d 100%)",
    streakOnly: true,
  },
  {
    id: "bg_brushed_alloy",
    category: "profile_background",
    name: "Brushed Alloy",
    price: 0,
    // Brushed aluminium trim: fine grain over a dark, softly lit metal.
    value:
      "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 3px), linear-gradient(100deg, #1f2124, #3a3d42 34%, #24262a 52%, #33363b 72%, #1c1e21)",
    streakOnly: true,
  },
  {
    id: "bg_kevlar",
    category: "profile_background",
    name: "Kevlar",
    price: 0,
    // Aramid weave, the gold cousin of carbon fiber. Same weave
    // technique as bg_carbon, kept dark so text still reads on it.
    value:
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(45deg, #4a3910 0px, #4a3910 3px, #2a2008 3px, #2a2008 6px)",
    streakOnly: true,
  },
  {
    id: "bg_pinstripe",
    category: "profile_background",
    name: "Pinstripe",
    price: 0,
    // Fine pinstripes with one red line, like hand-laid coachwork.
    value:
      "repeating-linear-gradient(90deg, transparent 0 69px, rgba(239,68,68,0.45) 69px 70px), repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 14px), linear-gradient(180deg, #151619, #0b0b0d)",
    streakOnly: true,
  },
  { id: "frame_brake_glow", category: "showcase_frame", name: "Brake Glow Ring", price: 0, value: "frame-brake-glow-ring", streakOnly: true },
  { id: "frame_racing_green", category: "showcase_frame", name: "Racing Green Ring", price: 0, value: "frame-racing-green-ring", streakOnly: true },
  { id: "frame_nardo", category: "showcase_frame", name: "Nardo Ring", price: 0, value: "frame-nardo-ring", streakOnly: true },
  // Epic
  {
    id: "name_midnight_pearl",
    category: "name_color",
    name: "Midnight Pearl",
    price: 0,
    // Pearl paint flipping violet to teal as you walk past it.
    value: "linear-gradient(90deg, #a78bfa, #c4b5fd, #f5f3ff, #5eead4, #a78bfa)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "bg_midnight_pearl",
    category: "profile_background",
    name: "Midnight Pearl",
    price: 0,
    // Pearl paint flipping violet to teal across the panel, with one
    // band of sheen where the light hits.
    value:
      "linear-gradient(160deg, transparent 38%, rgba(245,243,255,0.10) 46%, transparent 54%), linear-gradient(135deg, #1c1236 0%, #352461 38%, #1f4a50 72%, #0b1517 100%)",
    streakOnly: true,
  },
  { id: "frame_midnight_pearl", category: "showcase_frame", name: "Midnight Pearl Ring", price: 0, value: "frame-midnight-pearl-ring", streakOnly: true },
  {
    id: "name_liquid_chrome",
    category: "name_color",
    name: "Liquid Chrome",
    price: 0,
    // Mirror chrome with a cold blue edge, light running across it.
    value: "linear-gradient(90deg, #94a3b8, #e2e8f0, #ffffff, #93c5fd, #cbd5e1, #94a3b8)",
    effectClassName: "text-shimmer-anim",
    streakOnly: true,
  },
  {
    id: "bg_liquid_chrome",
    category: "profile_background",
    name: "Liquid Chrome",
    price: 0,
    value:
      "linear-gradient(160deg, rgba(255,255,255,0.0) 20%, rgba(255,255,255,0.20) 32%, rgba(255,255,255,0.0) 40%, rgba(147,197,253,0.16) 52%, rgba(255,255,255,0.0) 62%), radial-gradient(80% 50% at 50% 0%, rgba(226,232,240,0.22), transparent 72%), linear-gradient(180deg, #1a1d22, #0b0c0f)",
    streakOnly: true,
  },
  { id: "frame_liquid_chrome", category: "showcase_frame", name: "Liquid Chrome Ring", price: 0, value: "frame-liquid-chrome-ring", streakOnly: true },
  // Legendary
  {
    id: "name_eclipse",
    category: "name_color",
    name: "Eclipse",
    price: 0,
    // A total eclipse: white-gold corona into a cool violet sky.
    value: "linear-gradient(90deg, #fde68a, #fffbeb, #c4b5fd, #fffbeb, #fde68a)",
    effectClassName: "text-flip-anim",
    streakOnly: true,
  },
  {
    id: "bg_eclipse",
    category: "profile_background",
    name: "Eclipse",
    price: 0,
    // A black sun ringed by its corona, high in the panel.
    value:
      "radial-gradient(circle at 50% 22%, #050407 0 34px, rgba(255,251,235,0.95) 35px, rgba(253,230,138,0.55) 40px, rgba(196,181,253,0.22) 62px, transparent 110px), radial-gradient(90% 60% at 50% 20%, rgba(139,92,246,0.18), transparent 75%), linear-gradient(180deg, #0b0912, #060509)",
    streakOnly: true,
  },
  { id: "frame_eclipse", category: "showcase_frame", name: "Eclipse Ring", price: 0, value: "frame-eclipse-ring", streakOnly: true },
];

export const STORE_ITEMS: StoreItem[] = [
  ...PROFILE_ITEMS,
  ...STREAK_ITEMS,
  ...GARAGE_ITEMS,
  ...CREW_ITEMS,
  ...NAME_COLOR_ONLY_ITEMS,
];

const STORE_ITEM_BY_ID = new Map(STORE_ITEMS.map((item) => [item.id, item]));

export function getStoreItem(id: string): StoreItem | undefined {
  return STORE_ITEM_BY_ID.get(id);
}

/** `includeFounderOnly` defaults to false so every existing call site
 * (the vast majority of them) automatically excludes founder-exclusive
 * items without having to know that concept exists — a caller has to
 * deliberately opt in (after checking the viewer's own
 * profiles.is_founder) to ever see one listed. This is the display
 * side of the exclusivity; purchaseItemAction and the equip actions
 * separately enforce it server-side regardless of what the UI shows. */
export function listStoreItemsByCategory(
  category: StoreCategory,
  { includeFounderOnly = false }: { includeFounderOnly?: boolean } = {},
): StoreItem[] {
  return STORE_ITEMS.filter(
    (item) => item.category === category && (includeFounderOnly || !item.founderOnly),
  );
}
