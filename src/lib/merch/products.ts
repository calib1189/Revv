/**
 * SORZA tees, printed front and back. Prices are what the buyer pays, US
 * shipping included.
 *
 * Men's (unisex): the Comfort Colors 1717, a 6.1 oz garment-dyed heavyweight
 * tee, printed and shipped by Monster Digital through Printify (blueprint
 * 706, provider 29), in black, white or Pepper (the grey). It replaced the
 * thinner Gildan 5000 from Printful in Dec 2026. Printify's cost, front and
 * back, standard US shipping: about $25.08 for S–XL (Dec 2026 sample quote:
 * $19.73 printed + $5.35 shipping), more for 2XL/3XL, so $29.99 leaves
 * about $3.74 after card fees. Earlier men's orders were Gildan variants;
 * LEGACY_MENS still reads them.
 *
 * Women's: the Bella + Canvas 6400 relaxed tee, also from Monster Digital
 * through Printify (blueprint 472, provider 29), in black, white or pink,
 * with the logo red turned pink (a deeper rose on the pink shirt). It was
 * planned on Printful; Printify came out ~40c cheaper ($12.79 front-printed
 * for S–XL, Dec 2026) and keeps every tee with one printer. Its print area
 * is about 10x12 in., so it takes its own print files and shop photos, all
 * made from the men's by scripts/make-womens-tee-files.py
 * ({design}-womens-...).
 *
 * Cow Print: a girls' design, white only, in the women's tee (Bella+Canvas
 * 6400) and the crop (Lane Seven, below); no men's. A small S
 * with a cow-print fill and a hot pink stripe on the chest; the big
 * cow-print S over the tagline on the back. Print files (cow-womens-...)
 * are 3000x3600 for the 10x12 in. area; shop photos are on the same
 * Printful template as the other women's tees. Its crop files
 * (cow-crop-...) follow the crop's sizes below, the chest S kept at the
 * same printed size; its crop photos are Printify's AS Colour 4062
 * mockups of those files, like SORZA Classic's. Orders need 0152, which
 * adds "cow" to tee_orders' design check.
 *
 * Crop: the Lane Seven LS81000 women's crop tee (5.6 oz combed cotton,
 * about 18 in. long in M), through Printify Choice (blueprint 11082,
 * provider 99), in black, white, baby blue or bubblegum pink (sold as
 * Pink). SORZA Classic and Cow Print come in it. Printify prints it DTF only (a
 * film), so its print areas are "front_dtf" and "back_dtf". Cost, Dec 2026
 * draft product: $19.65 front and back for S-XL, $23.11 2XL, $24.81 3XL,
 * plus $4.95 standard US shipping, so $29.99 leaves about $4.26 after card
 * fees. Print areas: front 2280x2280 (square), back 2280x2736, so its own
 * print files (big-s-crop-...): a 3000x3000 front and a 3000x3600 back.
 * Printify only has line drawings of this shirt, so the shop photos are
 * its mockups of the AS Colour 4062 crop (same cut, 18.3 in.) with this
 * print, the baby blue and pink tinted from the white one.
 *
 * Print files: public/merch/print, in two inks: dark for the light shirts,
 * white for black and grey. The core designs come from
 * scripts/make-tee-print-files.py at 1800x2400 (150 DPI); the Limited Vice
 * City tee ("sunset"), the reworked Built. Rated. Ranked. and Built Not
 * Bought ("wordmark") are vector, rendered separately at 3600x4800
 * (300 DPI) over the same 12x16 in. area. The last two have a third print
 * file for the grey shirt (see printFor). Printify centres each file in the
 * print area and scales it to fit; the files are 3:4 like that area. Shop
 * photos: public/merch/3d and /4k (see teePhotos3d).
 */
export type TeeDesignId = "sunset" | "big-s" | "built-rated-ranked" | "wordmark" | "cow";

export const TEE_SIZES = ["S", "M", "L", "XL", "2XL", "3XL"] as const;
export type TeeSize = (typeof TEE_SIZES)[number];

/** Every colour any tee is sold in; each design lists its own. */
export const TEE_COLORS = ["black", "grey", "white", "sky", "pink", "babyblue"] as const;
export type TeeColor = (typeof TEE_COLORS)[number];

const CORE_COLORS = ["black", "grey", "white"] as const satisfies readonly TeeColor[];

/** Men's (unisex) or women's fit: each is its own blank. */
export const TEE_FITS = ["mens", "womens", "crop"] as const;
export type TeeFit = (typeof TEE_FITS)[number];

/** How a colour looks in the shop, whichever shirt it's on. */
export const TEE_COLOR_INFO: Record<TeeColor, { label: string; swatch: string }> = {
  black: { label: "Black", swatch: "#141313" },
  grey: { label: "Grey", swatch: "#5f605b" },
  white: { label: "White", swatch: "#fffefa" },
  sky: { label: "Sky", swatch: "#8ee0ff" },
  pink: { label: "Pink", swatch: "#fec4ce" },
  babyblue: { label: "Baby Blue", swatch: "#bfd2eb" },
};

interface TeeBlankColor {
  /** The printer's name for the colour. */
  name: string;
  /** Which print file goes on it: "ink" (dark) on light shirts, "white"
   * on dark ones; the women's pink shirt takes "rose". */
  ink: string;
  /** The printer's catalog variant per size the blank is sold in. */
  variants: Partial<Record<TeeSize, number>>;
}

/** Who prints a blank: Printful by catalog variant, or Printify by
 * blueprint, print provider and variant. */
export type TeePrinter =
  | { kind: "printful" }
  | {
      kind: "printify";
      blueprintId: number;
      printProviderId: number;
      /** The blank's names for the front and back print areas, when they
       * aren't plain "front" and "back" (DTF-only blanks use "front_dtf"). */
      positions?: { front: string; back: string };
    };

interface TeeBlank {
  /** "Men's" / "Women's" / "Crop", for the fit picker and receipts. */
  label: string;
  /** The sizes it's sold in, smallest first. */
  sizes: readonly TeeSize[];
  /** The shirt itself, for the sheet and checkout. */
  name: string;
  /** Sizing advice under the size picker. */
  sizeNote: string;
  printer: TeePrinter;
  colors: Partial<Record<TeeColor, TeeBlankColor>>;
  /** What the buyer pays, US shipping included, per size it's sold in. */
  priceCents: Partial<Record<TeeSize, number>>;
}

/** Bigger sizes cost the printer more, so they cost a little more here too. */
const PRICE_CENTS: Record<TeeSize, number> = { S: 2999, M: 2999, L: 2999, XL: 2999, "2XL": 3299, "3XL": 3499 };

export const TEE_BLANKS: Record<TeeFit, TeeBlank> = {
  mens: {
    label: "Men's",
    name: "Comfort Colors 1717 heavyweight",
    sizeNote: "Heavyweight, relaxed fit · size down for a closer fit",
    sizes: TEE_SIZES,
    printer: { kind: "printify", blueprintId: 706, printProviderId: 29 },
    priceCents: PRICE_CENTS,
    colors: {
      black: { name: "Black", ink: "white", variants: { S: 73196, M: 73200, L: 73204, XL: 73208, "2XL": 73212, "3XL": 79114 } },
      grey: { name: "Pepper", ink: "white", variants: { S: 79046, M: 79047, L: 79048, XL: 79049, "2XL": 79050, "3XL": 79155 } },
      white: { name: "White", ink: "ink", variants: { S: 73199, M: 73203, L: 73207, XL: 73211, "2XL": 73215, "3XL": 79169 } },
    },
  },
  womens: {
    label: "Women's",
    name: "Bella + Canvas 6400 relaxed tee",
    sizeNote: "Relaxed women's fit · size up for an oversized look",
    sizes: TEE_SIZES,
    printer: { kind: "printify", blueprintId: 472, printProviderId: 29 },
    priceCents: PRICE_CENTS,
    colors: {
      black: { name: "Black", ink: "white", variants: { S: 65123, M: 65128, L: 65133, XL: 65138, "2XL": 65143, "3XL": 65148 } },
      white: { name: "White", ink: "ink", variants: { S: 65125, M: 65130, L: 65135, XL: 65140, "2XL": 65145, "3XL": 65150 } },
      pink: { name: "Pink", ink: "rose", variants: { S: 66351, M: 66353, L: 66355, XL: 66357, "2XL": 66359, "3XL": 66361 } },
    },
  },
  crop: {
    label: "Crop",
    name: "Lane Seven LS81000 crop tee",
    sizeNote: "Cropped, relaxed fit · true to size",
    sizes: TEE_SIZES,
    printer: { kind: "printify", blueprintId: 11082, printProviderId: 99, positions: { front: "front_dtf", back: "back_dtf" } },
    priceCents: PRICE_CENTS,
    colors: {
      black: { name: "Black", ink: "white", variants: { S: 410638, M: 410639, L: 410640, XL: 410641, "2XL": 410642, "3XL": 410643 } },
      white: { name: "White", ink: "ink", variants: { S: 410666, M: 410667, L: 410668, XL: 410669, "2XL": 410670, "3XL": 410671 } },
      babyblue: { name: "Baby Blue", ink: "ink", variants: { S: 410631, M: 410632, L: 410633, XL: 410634, "2XL": 410635, "3XL": 410636 } },
      pink: { name: "Bubblegum Pink", ink: "ink", variants: { S: 410652, M: 410653, L: 410654, XL: 410655, "2XL": 410656, "3XL": 410657 } },
    },
  },
};

/** The Gildan 5000 men's shirts sold through Printful before the switch to
 * the 1717, so orders placed then still read as men's in their colour. */
const LEGACY_MENS: Partial<Record<TeeColor, readonly number[]>> = {
  black: [11546, 11547, 11548, 11549, 11550, 12644],
  grey: [15843, 15844, 15845, 15846, 15847, 15848],
  white: [11576, 11577, 11578, 11579, 11580, 12650],
  sky: [14981, 14982, 14983, 14984, 14985, 14986],
};

type FitColors = { colors: readonly TeeColor[]; defaultColor: TeeColor };

const WOMENS = { colors: ["black", "white", "pink"], defaultColor: "pink" } as const satisfies FitColors;

export interface TeeDesign {
  id: TeeDesignId;
  name: string;
  /** The colours it's sold in, in the order the sheet lists them. */
  colors: readonly TeeColor[];
  /** The colour it's shown in first, in the shop grid and the sheet. */
  defaultColor: TeeColor;
  /** What's printed where, for the shop. */
  detail: string;
  /** A limited drop: no new orders after this instant (UTC). */
  endsAt?: string;
  /** Shirts that take their own print file instead of their colour's
   * usual ink, e.g. "heather" for a version tuned for dark heather. */
  printFor?: Partial<Record<TeeColor, string>>;
  /** The women's fit, if the design comes in one: its colours and the one
   * it opens in. */
  womens?: FitColors;
  /** The crop, likewise. */
  crop?: FitColors;
  /** Not sold in the men's fit (a women's-only design); `colors` and
   * `defaultColor` then just mirror its first fit's. */
  noMens?: true;
}

export const TEE_DESIGNS: TeeDesign[] = [
  {
    id: "sunset",
    name: "Limited Vice City",
    colors: ["black", "white", "sky"],
    defaultColor: "sky",
    detail: "The S and SORZA on the chest, the sunset S and “SORZA Auto Club” on the back",
    // Sunday, December 6, 2026, 11:59:59 PM Eastern
    endsAt: "2026-12-07T04:59:59Z",
  },
  {
    id: "big-s",
    name: "SORZA Classic",
    colors: CORE_COLORS,
    defaultColor: "black",
    detail: "SORZA wordmark on the chest, the S and “The social network for car enthusiasts” on the back",
    womens: WOMENS,
    crop: { colors: ["black", "white", "babyblue", "pink"], defaultColor: "babyblue" },
  },
  {
    id: "built-rated-ranked",
    name: "Ranked",
    colors: CORE_COLORS,
    defaultColor: "white",
    detail: "The S on the chest; on the back the S over “Built. Rated. Ranked.”, from outline to solid",
    // red RANKED goes muddy on dark heather, so that shirt's is white
    printFor: { grey: "heather" },
    womens: WOMENS,
  },
  {
    // The id stays "wordmark": it's what tee_orders stores for past orders.
    id: "wordmark",
    name: "Built Not Bought",
    colors: CORE_COLORS,
    defaultColor: "black",
    detail: "The S on the chest; on the back the S over “Built Not Bought”, with a halftone NOT and speed lines through BOUGHT",
    // as on Built. Rated. Ranked., the red line is white on dark heather
    printFor: { grey: "heather" },
    womens: WOMENS,
  },
  {
    id: "cow",
    name: "Cow Print",
    colors: ["white"],
    defaultColor: "white",
    detail: "A small cow-print S on the chest; on the back the big cow-print S with a hot pink stripe over “The social network for car enthusiasts”",
    womens: { colors: ["white"], defaultColor: "white" },
    crop: { colors: ["white"], defaultColor: "white" },
    noMens: true,
  },
];

/** Whether a design can still be ordered: always for the core tees, until
 * its end date for a limited drop. */
export function teeOnSale(design: TeeDesign, now: number = Date.now()): boolean {
  return !design.endsAt || now <= Date.parse(design.endsAt);
}

/** The designs on the shelf right now. */
export function teesOnSale(now: number = Date.now()): TeeDesign[] {
  return TEE_DESIGNS.filter((d) => teeOnSale(d, now));
}

/** "Sun, Dec 7": a drop's last day, in US Eastern time, the same on the
 * server and in every browser. */
export function teeDropEndLabel(design: TeeDesign): string | null {
  if (!design.endsAt) return null;
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }).format(
    new Date(design.endsAt),
  );
}

function fitColors(design: TeeDesign, fit: TeeFit): FitColors | undefined {
  if (fit === "mens") return design.noMens ? undefined : design;
  return design[fit];
}

/** The fit a design's sheet and shop photo open in: men's, unless it
 * isn't sold in men's. */
export function teeDefaultFit(design: TeeDesign): TeeFit {
  return teeFits(design)[0] ?? "mens";
}

/** The fits a design comes in, men's first. */
export function teeFits(design: TeeDesign): TeeFit[] {
  return TEE_FITS.filter((f) => fitColors(design, f));
}

/** A design's colours in one fit (none if it doesn't come in that fit). */
export function teeColors(design: TeeDesign, fit: TeeFit): readonly TeeColor[] {
  return fitColors(design, fit)?.colors ?? [];
}

/** The colour a design opens in, in one fit. */
export function teeDefaultColor(design: TeeDesign, fit: TeeFit): TeeColor {
  return fitColors(design, fit)?.defaultColor ?? design.defaultColor;
}

/** How a fit reads after a design's name on receipts and labels: "" for
 * men's, " (women's)", " (crop)". */
export function teeFitSuffix(fit: TeeFit): string {
  return fit === "mens" ? "" : ` (${TEE_BLANKS[fit].label.toLowerCase()})`;
}

export function isTeeFit(fit: string): fit is TeeFit {
  return (TEE_FITS as readonly string[]).includes(fit);
}

export function teeById(id: string): TeeDesign | undefined {
  return TEE_DESIGNS.find((d) => d.id === id);
}

export function isTeeSize(size: string): size is TeeSize {
  return (TEE_SIZES as readonly string[]).includes(size);
}

export function isTeeColor(color: string): color is TeeColor {
  return (TEE_COLORS as readonly string[]).includes(color);
}

/** The sizes a fit is sold in. */
export function teeSizes(fit: TeeFit = "mens"): readonly TeeSize[] {
  return TEE_BLANKS[fit].sizes;
}

/** A size's price in a fit; 0 for a size the fit isn't sold in (teeOrderLine
 * refuses those). */
export function teePriceCents(size: TeeSize, fit: TeeFit = "mens"): number {
  return TEE_BLANKS[fit].priceCents[size] ?? 0;
}

/** A fit's lowest price. */
export function teeFromCents(fit: TeeFit = "mens"): number {
  return Math.min(...teeSizes(fit).map((s) => teePriceCents(s, fit)));
}

/** The starting price, for the shelf. */
export const TEE_FROM_CENTS = Math.min(...TEE_FITS.map((f) => teeFromCents(f)));

/** A design, size, colour and fit as one orderable line, or null if any
 * of them isn't sold: an unknown design, size, colour or fit, a colour or
 * fit that design doesn't come in, or a limited drop that has ended. */
export function teeOrderLine(
  designId: string,
  size: string,
  color: string,
  now: number = Date.now(),
  fit: string = "mens",
): { design: TeeDesign; size: TeeSize; color: TeeColor; fit: TeeFit; variantId: number; priceCents: number } | null {
  const design = teeById(designId);
  if (!design || !isTeeSize(size) || !isTeeColor(color) || !isTeeFit(fit)) return null;
  if (!teeColors(design, fit).includes(color) || !teeOnSale(design, now)) return null;
  const variantId = TEE_BLANKS[fit].colors[color]?.variants[size];
  const priceCents = TEE_BLANKS[fit].priceCents[size];
  if (!variantId || !priceCents || !TEE_BLANKS[fit].sizes.includes(size)) return null;
  return { design, size, color, fit, variantId, priceCents };
}

/** An order's fit and colour from the variant saved on it, including the
 * Gildan variants of men's orders placed before the 1717. Printful and
 * Printify variant ids don't overlap (checked Dec 2026). */
export function teeVariant(variantId: number): { fit: TeeFit; color: TeeColor } | null {
  for (const fit of TEE_FITS) {
    for (const color of TEE_COLORS) {
      const blank = TEE_BLANKS[fit].colors[color];
      if (blank && Object.values(blank.variants).includes(variantId)) return { fit, color };
    }
  }
  for (const color of TEE_COLORS) if (LEGACY_MENS[color]?.includes(variantId)) return { fit: "mens", color };
  return null;
}

/** An order's colour from the variant saved on it. */
export function teeColorForVariant(variantId: number): TeeColor | null {
  return teeVariant(variantId)?.color ?? null;
}

/** The print files the printer downloads: the front and back of the design,
 * in the ink that shows on that shirt, sized for that fit's print area. */
export function teePrintFiles(
  designId: TeeDesignId,
  color: TeeColor,
  siteUrl: string,
  fit: TeeFit = "mens",
): { type: "front" | "back"; url: string }[] {
  const ink = TEE_BLANKS[fit].colors[color]?.ink ?? "ink";
  const file = fit === "mens" ? designId : `${designId}-${fit}`;
  const inkFor = fit === "mens" ? (teeById(designId)?.printFor?.[color] ?? ink) : ink;
  return (["front", "back"] as const).map((type) => ({ type, url: `${siteUrl}/merch/print/${file}-${type}-${inkFor}.png` }));
}

/** Transparent cut-outs of the shirt (front and back, aligned), for the
 * shop's 3D turntable. The men's core designs are drawn on Printful's
 * Comfort Colors 1717 template (scripts/make-1717-tee-photos.py), the
 * women's on its Bella + Canvas 6400 one; the ended Sunset drop keeps its
 * Gildan 5000 images. */
export function teePhotos3d(designId: TeeDesignId, color: TeeColor, fit: TeeFit = "mens"): { front: string; back: string } {
  const name = fit === "mens" ? `${designId}-${color}` : `${designId}-${fit}-${color}`;
  return { front: `/merch/3d/${name}-front.webp`, back: `/merch/3d/${name}-back.webp` };
}

/** The same cut-outs at 3292x3916, for the full-screen viewer: the shirt
 * scaled up from Printful's template, the design from the print files at
 * full detail, so the print stays sharp when zoomed. Same framing as
 * teePhotos3d, so one can stand in for the other while it loads. */
export function teePhotos4k(designId: TeeDesignId, color: TeeColor, fit: TeeFit = "mens"): { front: string; back: string } {
  const name = fit === "mens" ? `${designId}-${color}` : `${designId}-${fit}-${color}`;
  return { front: `/merch/4k/${name}-front.webp`, back: `/merch/4k/${name}-back.webp` };
}

/** Whether tees can be sold right now: switched on (MERCH_ENABLED; admins
 * can test before that), with Stripe to take the money and Printify (token
 * and shop) to print. Never take a payment that can't be fulfilled. */
export function merchEnabled(isAdmin = false): boolean {
  const on = process.env.MERCH_ENABLED === "true" || isAdmin;
  return on && Boolean(process.env.STRIPE_SECRET_KEY && process.env.PRINTIFY_API_TOKEN && process.env.PRINTIFY_SHOP_ID);
}
