import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TEE_BLANKS,
  TEE_COLORS,
  TEE_DESIGNS,
  TEE_SIZES,
  isTeeColor,
  merchEnabled,
  teeById,
  teeColorForVariant,
  teeColors,
  teeDefaultColor,
  teeDefaultFit,
  teeFitSuffix,
  teeFromCents,
  teeSizes,
  TEE_FROM_CENTS,
  teeFits,
  teeVariant,
  teeOrderLine,
  teePhotos3d,
  teePhotos4k,
  teePrintFiles,
  teeOnSale,
  teesOnSale,
} from "@/lib/merch/products";

afterEach(() => vi.unstubAllEnvs());

const BEFORE_END = Date.parse("2026-12-07T04:59:58Z");
const AFTER_END = Date.parse("2026-12-07T05:00:00Z");

describe("tee catalog", () => {
  it("has the three core designs in black, grey and white, and the Sunset drop in black, white and sky", () => {
    expect(TEE_DESIGNS.map((d) => d.id)).toEqual(["sunset", "big-s", "built-rated-ranked", "wordmark", "cow"]);
    expect(TEE_COLORS).toEqual(["black", "grey", "white", "sky", "pink", "babyblue"]);
    expect(TEE_DESIGNS.map((d) => d.defaultColor)).toEqual(["sky", "black", "white", "black", "white"]);
    for (const id of ["big-s", "built-rated-ranked", "wordmark"]) expect(teeById(id)?.colors).toEqual(["black", "grey", "white"]);
    expect(teeById("sunset")?.colors).toEqual(["black", "white", "sky"]);
  });

  it("only sells a design in its own colours", () => {
    expect(teeOrderLine("sunset", "M", "white", BEFORE_END)?.variantId).toBe(73203);
    expect(teeOrderLine("sunset", "M", "grey", BEFORE_END)).toBeNull();
    // the 1717 isn't sold in sky, so the ended drop's sky shirt can't be ordered
    expect(teeOrderLine("sunset", "M", "sky", BEFORE_END)).toBeNull();
    expect(teeOrderLine("big-s", "M", "sky")).toBeNull();
  });

  it("ends the Sunset drop at its end date, and leaves the core tees on sale", () => {
    const sunset = teeById("sunset")!;
    expect(sunset.endsAt).toBe("2026-12-07T04:59:59Z");
    expect(teeOnSale(sunset, BEFORE_END)).toBe(true);
    expect(teeOnSale(sunset, AFTER_END)).toBe(false);
    expect(teeOrderLine("sunset", "L", "black", AFTER_END)).toBeNull();
    expect(teeOrderLine("big-s", "L", "black", AFTER_END)?.variantId).toBe(73204);
    expect(teeOnSale(teeById("big-s")!, AFTER_END)).toBe(true);
    expect(teesOnSale(AFTER_END).map((d) => d.id)).toEqual(["big-s", "built-rated-ranked", "wordmark", "cow"]);
    expect(teesOnSale(BEFORE_END).map((d) => d.id)).toEqual(["sunset", "big-s", "built-rated-ranked", "wordmark", "cow"]);
  });

  it("maps every colour and size to its own Printify variant", () => {
    const line = (c: string, s: string) => teeOrderLine("big-s", s, c, BEFORE_END)?.variantId;
    const ids = ["black", "grey", "white"].flatMap((c) => TEE_SIZES.map((s) => line(c, s)));
    expect(ids.every((id) => Number.isInteger(id) && (id ?? 0) > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("orders the Comfort Colors 1717 from Monster Digital on Printify: black, white, Pepper", () => {
    expect(TEE_BLANKS.mens.printer).toEqual({ kind: "printify", blueprintId: 706, printProviderId: 29 });
    expect(teeOrderLine("big-s", "L", "black")?.variantId).toBe(73204);
    expect(teeOrderLine("big-s", "L", "white")?.variantId).toBe(73207);
    expect(teeOrderLine("big-s", "L", "grey")?.variantId).toBe(79048);
    expect(teeOrderLine("big-s", "3XL", "white")?.variantId).toBe(79169);
    expect(TEE_BLANKS.womens.printer).toEqual({ kind: "printify", blueprintId: 472, printProviderId: 29 });
  });

  it("prices in whole cents, more for the bigger sizes, the same in every colour", () => {
    for (const color of ["black", "grey", "white"]) {
      const line = (size: string) => teeOrderLine("big-s", size, color, BEFORE_END);
      expect(line("S")?.priceCents).toBe(2999);
      expect(line("XL")?.priceCents).toBe(2999);
      expect(line("2XL")?.priceCents).toBe(3299);
      expect(line("3XL")?.priceCents).toBe(3499);
    }
  });

  it("resolves an order line, and rejects anything off the menu", () => {
    expect(teeOrderLine("wordmark", "M", "grey")).toEqual({
      design: teeById("wordmark"),
      size: "M",
      color: "grey",
      fit: "mens",
      variantId: 79047,
      priceCents: 2999,
    });
    expect(teeOrderLine("wordmark", "XS", "grey")).toBeNull();
    expect(teeOrderLine("cosmic", "M", "grey")).toBeNull();
    expect(teeOrderLine("wordmark", "M", "red")).toBeNull();
  });

  it("knows a colour from its variant, for 1717 orders and Gildan orders already placed", () => {
    expect(teeVariant(79155)).toEqual({ fit: "mens", color: "grey" });
    expect(teeVariant(73196)).toEqual({ fit: "mens", color: "black" });
    expect(teeColorForVariant(11546)).toBe("black");
    expect(teeColorForVariant(12650)).toBe("white");
    expect(teeColorForVariant(15848)).toBe("grey");
    expect(teeColorForVariant(14986)).toBe("sky");
    expect(teeColorForVariant(1)).toBeNull();
    expect(isTeeColor("grey")).toBe(true);
    expect(isTeeColor("Dark Heather")).toBe(false);
  });

  it("prints dark ink on white shirts and white ink on black and grey", () => {
    const urls = (c: "black" | "grey" | "white") => teePrintFiles("big-s", c, "https://sorza.net");
    expect(urls("white")).toEqual([
      { type: "front", url: "https://sorza.net/merch/print/big-s-front-ink.png" },
      { type: "back", url: "https://sorza.net/merch/print/big-s-back-ink.png" },
    ]);
    expect(urls("black")[1].url).toBe("https://sorza.net/merch/print/big-s-back-white.png");
    expect(urls("grey")[1].url).toBe("https://sorza.net/merch/print/big-s-back-white.png");
    // sky is a light shirt, so it takes the dark-ink print like white
    expect(teePrintFiles("sunset", "sky", "https://sorza.net")[1].url).toBe("https://sorza.net/merch/print/sunset-back-ink.png");
    expect(teePrintFiles("sunset", "black", "https://sorza.net")[0].url).toBe("https://sorza.net/merch/print/sunset-front-white.png");
    // Ranked (built-rated-ranked) has its own file for dark heather; its others follow the shirt's ink
    expect(teePrintFiles("built-rated-ranked", "grey", "https://sorza.net")[1].url).toBe(
      "https://sorza.net/merch/print/built-rated-ranked-back-heather.png",
    );
    expect(teePrintFiles("built-rated-ranked", "black", "https://sorza.net")[1].url).toBe(
      "https://sorza.net/merch/print/built-rated-ranked-back-white.png",
    );
    expect(teePrintFiles("wordmark", "grey", "https://sorza.net")[0].url).toBe("https://sorza.net/merch/print/wordmark-front-heather.png");
  });

  it("has shop photos for each design in each colour", () => {
    expect(teePhotos3d("wordmark", "white")).toEqual({
      front: "/merch/3d/wordmark-white-front.webp",
      back: "/merch/3d/wordmark-white-back.webp",
    });
    expect(teePhotos4k("big-s", "grey").back).toBe("/merch/4k/big-s-grey-back.webp");
  });
});

describe("merchEnabled", () => {
  it("needs the switch (or an admin), Stripe and Printify", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test");
    vi.stubEnv("PRINTIFY_API_TOKEN", "pfy");
    vi.stubEnv("PRINTIFY_SHOP_ID", "123");
    vi.stubEnv("MERCH_ENABLED", "");
    expect(merchEnabled()).toBe(false);
    expect(merchEnabled(true)).toBe(true);
    vi.stubEnv("MERCH_ENABLED", "true");
    expect(merchEnabled()).toBe(true);
    vi.stubEnv("PRINTIFY_SHOP_ID", "");
    expect(merchEnabled(true)).toBe(false);
    vi.stubEnv("PRINTIFY_SHOP_ID", "123");
    vi.stubEnv("PRINTIFY_API_TOKEN", "");
    expect(merchEnabled(true)).toBe(false);
  });
});

describe("women's fit", () => {
  it("comes on the three core designs, in black, white and pink, and not on the Sunset drop", () => {
    for (const id of ["big-s", "built-rated-ranked", "wordmark"]) {
      expect(teeFits(teeById(id)!).slice(0, 2)).toEqual(["mens", "womens"]);
      expect(teeColors(teeById(id)!, "womens")).toEqual(["black", "white", "pink"]);
    }
    expect(teeFits(teeById("sunset")!)).toEqual(["mens"]);
    expect(teeOrderLine("sunset", "M", "black", BEFORE_END, "womens")).toBeNull();
  });

  it("orders the Bella + Canvas 6400 from Monster Digital for each colour and size", () => {
    expect(teeOrderLine("big-s", "M", "pink", Date.now(), "womens")?.variantId).toBe(66353);
    expect(teeOrderLine("wordmark", "L", "black", Date.now(), "womens")?.variantId).toBe(65133);
    expect(teeOrderLine("built-rated-ranked", "3XL", "white", Date.now(), "womens")?.variantId).toBe(65150);
    const ids = ["black", "white", "pink"].flatMap((c) => TEE_SIZES.map((s) => teeOrderLine("big-s", s, c, Date.now(), "womens")?.variantId));
    expect(ids.every((id) => Number.isInteger(id) && (id ?? 0) > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only sells colours the fit comes in, and rejects an unknown fit", () => {
    expect(teeOrderLine("big-s", "M", "grey", Date.now(), "womens")).toBeNull();
    expect(teeOrderLine("big-s", "M", "pink", Date.now(), "mens")).toBeNull();
    expect(teeOrderLine("big-s", "M", "black", Date.now(), "kids")).toBeNull();
  });

  it("knows the fit and colour from the variant, and men's orders read as before", () => {
    expect(teeVariant(66353)).toEqual({ fit: "womens", color: "pink" });
    expect(teeVariant(65123)).toEqual({ fit: "womens", color: "black" });
    expect(teeVariant(11546)).toEqual({ fit: "mens", color: "black" });
    expect(teeColorForVariant(66361)).toBe("pink");
    expect(teeVariant(1)).toBeNull();
  });

  it("prints the women's files: pink accents, rose on the pink shirt, no heather file", () => {
    const urls = (c: "black" | "white" | "pink") => teePrintFiles("built-rated-ranked", c, "https://sorza.net", "womens");
    expect(urls("black")).toEqual([
      { type: "front", url: "https://sorza.net/merch/print/built-rated-ranked-womens-front-white.png" },
      { type: "back", url: "https://sorza.net/merch/print/built-rated-ranked-womens-back-white.png" },
    ]);
    expect(urls("white")[1].url).toBe("https://sorza.net/merch/print/built-rated-ranked-womens-back-ink.png");
    expect(urls("pink")[0].url).toBe("https://sorza.net/merch/print/built-rated-ranked-womens-front-rose.png");
  });

  it("has its own shop photos", () => {
    expect(teePhotos3d("wordmark", "pink", "womens")).toEqual({
      front: "/merch/3d/wordmark-womens-pink-front.webp",
      back: "/merch/3d/wordmark-womens-pink-back.webp",
    });
    expect(teePhotos4k("big-s", "black", "womens").back).toBe("/merch/4k/big-s-womens-black-back.webp");
  });
});

describe("crop fit", () => {
  it("comes on SORZA Classic in black, white, baby blue and pink, opening in baby blue", () => {
    expect(teeFits(teeById("big-s")!)).toEqual(["mens", "womens", "crop"]);
    expect(teeColors(teeById("big-s")!, "crop")).toEqual(["black", "white", "babyblue", "pink"]);
    expect(teeDefaultColor(teeById("big-s")!, "crop")).toBe("babyblue");
    for (const id of ["built-rated-ranked", "wordmark", "sunset"]) expect(teeFits(teeById(id)!)).not.toContain("crop");
    expect(teeFits(teeById("cow")!)).toContain("crop");
    expect(teeOrderLine("wordmark", "M", "black", Date.now(), "crop")).toBeNull();
  });

  it("orders the Lane Seven LS81000 through Printify Choice, on its DTF print areas, a variant per colour and size", () => {
    expect(TEE_BLANKS.crop.printer).toEqual({
      kind: "printify",
      blueprintId: 11082,
      printProviderId: 99,
      positions: { front: "front_dtf", back: "back_dtf" },
    });
    expect(teeOrderLine("big-s", "M", "babyblue", Date.now(), "crop")?.variantId).toBe(410632);
    expect(teeOrderLine("big-s", "L", "black", Date.now(), "crop")?.variantId).toBe(410640);
    expect(teeOrderLine("big-s", "3XL", "pink", Date.now(), "crop")?.variantId).toBe(410657);
    expect(teeOrderLine("big-s", "M", "grey", Date.now(), "crop")).toBeNull();
    const ids = ["black", "white", "babyblue", "pink"].flatMap((c) => teeSizes("crop").map((s) => teeOrderLine("big-s", s, c, Date.now(), "crop")?.variantId));
    expect(ids.every((id) => Number.isInteger(id) && (id ?? 0) > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(teeVariant(410632)).toEqual({ fit: "crop", color: "babyblue" });
    expect(teeVariant(410653)).toEqual({ fit: "crop", color: "pink" });
  });

  it("costs the same as the other tees", () => {
    expect(teeOrderLine("big-s", "S", "black", Date.now(), "crop")?.priceCents).toBe(2999);
    expect(teeOrderLine("big-s", "2XL", "black", Date.now(), "crop")?.priceCents).toBe(3299);
    expect(teeOrderLine("big-s", "3XL", "black", Date.now(), "crop")?.priceCents).toBe(3499);
    expect(teeFromCents("crop")).toBe(2999);
    expect(TEE_FROM_CENTS).toBe(2999);
  });

  it("prints and shows its own files", () => {
    expect(teePrintFiles("big-s", "babyblue", "https://sorza.net", "crop")).toEqual([
      { type: "front", url: "https://sorza.net/merch/print/big-s-crop-front-ink.png" },
      { type: "back", url: "https://sorza.net/merch/print/big-s-crop-back-ink.png" },
    ]);
    expect(teePrintFiles("big-s", "black", "https://sorza.net", "crop")[1].url).toBe("https://sorza.net/merch/print/big-s-crop-back-white.png");
    expect(teePhotos3d("big-s", "pink", "crop").front).toBe("/merch/3d/big-s-crop-pink-front.webp");
    expect(teePhotos4k("big-s", "babyblue", "crop").back).toBe("/merch/4k/big-s-crop-babyblue-back.webp");
    expect(teeFitSuffix("crop")).toBe(" (crop)");
    expect(teeFitSuffix("womens")).toBe(" (women's)");
    expect(teeFitSuffix("mens")).toBe("");
  });
});

describe("Cow Print", () => {
  it("comes in the women's tee and the crop, white only, never men's", () => {
    const cow = teeById("cow")!;
    expect(teeFits(cow)).toEqual(["womens", "crop"]);
    expect(teeDefaultFit(cow)).toBe("womens");
    expect(teeDefaultFit(teeById("big-s")!)).toBe("mens");
    expect(teeColors(cow, "womens")).toEqual(["white"]);
    expect(teeOrderLine("cow", "L", "white", Date.now())).toBeNull();
    expect(teeOrderLine("cow", "M", "white", Date.now(), "crop")?.variantId).toBe(410667);
    expect(teeOrderLine("cow", "M", "pink", Date.now(), "crop")).toBeNull();
    expect(teeOrderLine("cow", "M", "black", Date.now(), "womens")).toBeNull();
    expect(teeOrderLine("cow", "L", "white", Date.now(), "womens")?.variantId).toBe(65135);
    expect(teeOrderLine("cow", "L", "white", Date.now(), "womens")?.priceCents).toBe(2999);
  });

  it("prints its own files and has its own photos", () => {
    expect(teePrintFiles("cow", "white", "https://sorza.net", "womens")[0].url).toBe("https://sorza.net/merch/print/cow-womens-front-ink.png");
    expect(teePhotos4k("cow", "white", "womens").front).toBe("/merch/4k/cow-womens-white-front.webp");
    expect(teePrintFiles("cow", "white", "https://sorza.net", "crop").map((f) => f.url)).toEqual([
      "https://sorza.net/merch/print/cow-crop-front-ink.png",
      "https://sorza.net/merch/print/cow-crop-back-ink.png",
    ]);
    expect(teePhotos3d("cow", "white", "crop").back).toBe("/merch/3d/cow-crop-white-back.webp");
  });
});
