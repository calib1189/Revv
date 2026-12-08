import type { VehicleKind } from "@/lib/vehicles/category";

/*
 * The AI build rating's instructions, written for the kind of vehicle
 * being rated. Cars read exactly as they always have; a bike, truck or
 * ATV/UTV gets the same scale and the same five categories, with the
 * places a car-only reading would be unfair spelled out: a bike has no
 * cabin (its `interior` is the cockpit), a truck's lift, tires and armor
 * are real modifications rather than odd fitment, and a quad is never
 * marked down for not having a truck's cab or bed.
 */

interface KindWords {
  /** "car build", "motorcycle build", "truck build" */
  noun: string;
  lookAt: string;
  majorMods: string;
  performance: string;
  wheelsFitment: string;
  interior: string;
  noInteriorPhotos: string;
}

const WORDS: Record<VehicleKind, KindWords> = {
  car: {
    noun: "car",
    lookAt: "paint, body panels, bumpers, lights, wheels, stance, and interior",
    majorMods:
      "Custom paint, custom-fabricated panels, widebody kits, and other bodywork are major modifications",
    performance: "engine/drivetrain mods, exhaust, intake, tuning — actual go-fast work, not looks",
    wheelsFitment: "wheel choice, wheel/tire fitment, stance, ride height",
    interior: "condition and any interior modifications — seats, gauges, audio, trim",
    noInteriorPhotos: "a car with no interior photos",
  },
  bike: {
    noun: "motorcycle",
    lookAt:
      "paint, tank, fairings and bodywork, lights, exhaust, wheels, suspension, stance, and the cockpit (seat, bars, controls, gauges)",
    majorMods:
      "Custom paint, custom or swapped fairings and bodywork, fabricated subframes and tails, and full exhaust systems are major modifications",
    performance: "engine mods, exhaust, intake, tuning, gearing — actual go-fast work, not looks",
    wheelsFitment: "wheel choice, tires, suspension setup and quality, stance, ride height",
    interior:
      "the cockpit, since a motorcycle has no cabin — seat, bars, grips, levers, controls, mirrors, gauges: their condition and any modifications",
    noInteriorPhotos: "a bike with no close-up of its cockpit",
  },
  atv: {
    noun: "quad or side-by-side",
    lookAt:
      "plastics and body panels, paint or wrap, lights, wheels and tires, lift and suspension, bumpers, racks, winch, armor and skid plates, exhaust, and the cockpit (an ATV's seat, bars and controls, or a side-by-side's cage, roof, doors and cab)",
    majorMods:
      "This is an ATV or UTV and is judged as one: never mark it down for lacking a car or truck's cab, doors, bed or bodywork. Lift kits and long-travel suspension, aftermarket wheels and tires, full exhaust and intake, custom wraps or plastics, fabricated bumpers, cages and armor, and portal or gear-reduction work are major modifications — a lift, bigger tires, a winch, snorkels and racks are real modifications, not odd fitment",
    performance:
      "engine mods, exhaust, intake, tuning, clutch kits, gearing, snorkels and lockers — actual go-fast or go-anywhere work, not looks",
    wheelsFitment: "wheel and tire choice and size, suspension and lift, stance, ground clearance",
    interior:
      "the cockpit — an ATV's seat, bars, grips, controls and gauges, or a side-by-side's seats, harnesses, steering wheel, dash, cage and cab: their condition and any modifications",
    noInteriorPhotos: "a quad or side-by-side with no close-up of its cockpit",
  },
  truck: {
    noun: "truck",
    lookAt:
      "paint, body panels, bumpers, lights, wheels and tires, lift or level, stance, armor and off-road gear, the bed, and interior",
    majorMods:
      "Custom paint, fabricated bumpers and armor, long-travel or lift suspension work, and bed builds are major modifications — a lift, bigger tires and off-road gear are real modifications, not odd fitment",
    performance:
      "engine/drivetrain mods, exhaust, intake, tuning, gearing, lockers — actual go-fast or go-anywhere work, not looks",
    wheelsFitment: "wheel and tire choice and size, fitment, lift or level, stance, ride height",
    interior: "condition and any interior modifications — seats, gauges, audio, trim",
    noInteriorPhotos: "a truck with no interior photos",
  },
};

/** Judge a build by the style it's going for. A stance car's tuck and
 * camber, a show car's lack of power, a lifted truck's size are the point
 * of those builds; without this the model sometimes marked them down for
 * being impractical or limiting performance (a stanced MK7 GTI, Dec 2026). */
function styleRule(noun: string): string {
  return (
    `Judge the build on its own terms. First work out the style this ${noun} is ` +
    "going for (stance, static or bagged, VIP, show, OEM+, track, drift, drag, " +
    "sleeper, restomod, lifted or off-road, overland, rat rod, and so on) and " +
    "rate how well it carries out that style. The trade-offs that come with a " +
    "style are its point, not flaws: never mark a build down, in the score or " +
    "in `limitingFactors`, for being impractical, uncomfortable, low, loud, hard " +
    "to drive, or not built for something it isn't trying to be. This only " +
    "removes unfair penalties; it adds no bonus. Having a recognizable style " +
    "earns nothing by itself: score the quality, finish and scope of the work " +
    "exactly as strictly as for any other build, on the same scale. A stance " +
    "build's tuck, poke, low ride height and camber are judged as fitment, on " +
    "how cleanly they're done, never as a performance problem. Each facet " +
    "still scores only the work actually there.\n\n" +
    "Set `buildStyle` to the one group the build belongs to: \"looks\" " +
    "(stance, static or bagged, VIP, show, OEM+, a cruiser, an audio build), " +
    "\"speed\" (track, drift, drag, sleeper, or any build centred on real " +
    "performance work), \"offroad\" (lifted, off-road, overland, crawling), " +
    "\"exotic\" (a supercar, hypercar or high-end exotic kept close to " +
    "factory), \"classic\" (a classic kept original or restored to " +
    "factory), or \"general\" (a daily or a build with no clear style). " +
    "Each group has one facet that matters less to it: `performance` for " +
    "looks, `appearance` for speed and offroad, `modifications` for exotic " +
    "and classic. Weakness there pulls the headline score down only a " +
    "little, far less than for a build it matters to, but it still counts, " +
    "and strength there counts in full. General builds have no such facet. " +
    "`limitingFactors` names what would take the build further in its own " +
    "style, never a different kind of build, and doesn't make the facet " +
    "that matters less to its style the main thing holding it back (a looks " +
    "build's engine bay's looks are still fair game).\n\n"
  );
}

export function ratingPrompt(kind: VehicleKind = "car"): string {
  const w = WORDS[kind];
  return (
    `You are rating a ${w.noun} build for a fun, gamified ranking feature on an ` +
    "automotive social app — think of it like a video game rank, not a " +
    "professional appraisal. The photos are the primary evidence — look " +
    `closely at ${w.lookAt} for anything custom or modified, even if it isn't itemized in ` +
    `the build details below. ${w.majorMods} — weigh them ` +
    "at least as heavily as bolt-on parts. Give an honest but encouraging " +
    "precise score from 0 to 100 with two decimal places (e.g. 83.47, " +
    "71.82, 94.16). Every hundredth is available: don't round to whole, " +
    "half or quarter points (.00, .25, .50, .75) — use the decimals for " +
    "real differentiation between similar builds, considering " +
    `how coherent and well-executed the build looks and how clean the ${w.noun} ` +
    `presents in the photos. A bone-stock ${w.noun} isn't bad, it just scores ` +
    `lower than a thoughtfully built one — but only call a ${w.noun} stock if ` +
    "the photos actually look stock. Reserve 90+ for genuinely " +
    "exceptional, heavily customized builds and 100 for something truly " +
    "showstopping — don't hand it out easily, but don't withhold it from " +
    "a build that clearly earns it either.\n\n" +
    styleRule(w.noun) +
    "Then explain the score in two parts. `strengths`: one to two sentences " +
    "naming the specific things you actually see that earned this score — " +
    "particular mods, paint quality, how coherent the theme is. " +
    "`limitingFactors`: one to two sentences naming the SPECIFIC, ACTIONABLE " +
    "things holding the score back from being higher — what looks " +
    "unfinished, inconsistent, or missing, or if the build is already " +
    "excellent, what the very highest tier would still require. Never say " +
    "something vague like 'needs more mods' without naming what kind.\n\n" +
    "Finally, break your read of the build down into five independent " +
    "0-100 subscores, each with one or two decimals and the same care " +
    "about not rounding — each is your own honest judgment of that one facet " +
    "alone, not a component that has to add up to the headline score: " +
    "`appearance` (paint, body condition, panel gaps, overall visual " +
    `presentation), \`performance\` (${w.performance}), \`wheelsFitment\` ` +
    `(${w.wheelsFitment}), \`interior\` ` +
    `(${w.interior}), and \`modifications\` (the overall scope and ambition of the ` +
    "build's mods as a whole, stock being low here). Satin, matte, flat and " +
    "frozen finishes, in paint or wrap, are deliberate low-sheen choices, not " +
    "dull, oxidized, rough or unfinished paint: judge them as that finish — " +
    "even, consistent sheen and clean edges — and never mark them down, in " +
    "`appearance` or `limitingFactors`, for not being glossy. Only call paint " +
    "faded, rough or worn where you see uneven sheen, patches, peeling, " +
    "scratches or primer. Score each facet on " +
    `what's actually visible — ${w.noInteriorPhotos} still gets ` +
    "an honest `interior` score based on what little is visible or, if " +
    "truly nothing is visible, a neutral middle-of-the-road score rather " +
    "than guessing high or low."
  );
}
