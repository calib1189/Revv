"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Sheet } from "@/components/ui/sheet";
import { PointsIcon } from "@/components/ui/points-icon";
import { HEADER_HEIGHT } from "@/components/shell/tab-pager-shell";
import { PointsWallet } from "@/features/store/points-packs";
import { LookPreview, StyledName, type Look, type LookScope, type PreviewMedia } from "@/features/store/look-preview";
import { ItemTile, CATEGORY_KIND, scopeOf } from "@/features/store/item-tile";
import { purchaseItemAction, equipItemAction } from "@/features/store/actions";
import { equipCrewItemAction } from "@/features/crews/actions";
import { DecalSheet, type DecalOffer } from "@/features/decals/decal-sheet";
import { PosterSheet } from "@/features/posters/poster-card";
import { TeeSheet } from "@/features/shop/tee-sheet";
import { TeeBagSheet } from "@/features/shop/tee-bag-sheet";
import { teeBag, useTeeBag } from "@/features/shop/use-tee-bag";
import { bagCount } from "@/lib/merch/bag";
import { PRODUCT_STAGE, PosterPrint, StickerArt, TeeStill } from "@/features/shop/product-art";
import type { PosterOffer } from "@/lib/posters/offer";
import { TEE_COLOR_INFO, TEE_FROM_CENTS, teeById, teeDropEndLabel, teeOnSale, teesOnSale, type TeeDesign } from "@/lib/merch/products";
import { DropCountdown } from "@/features/shop/drop-countdown";
import { listStoreItemsByCategory, getStoreItem, STORE_CATEGORY_LABELS, type StoreCategory, type StoreItem } from "@/lib/store/catalog";
import { RARITY_COLOR, RARITY_LABEL, rarityFor } from "@/lib/store/rarity";
import { featuredItem } from "@/lib/store/featured";
import { RANK_LABELS } from "@/lib/rating/rank";
import { formatUsd } from "@/lib/points/packs";
import type { ShopOrder } from "@/lib/db/shop-orders";
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  GemIcon,
  SearchIcon,
  FlameIcon,
  PackageIcon,
  ShoppingBagIcon,
  StarIcon,
} from "@/components/ui/icons";

type Equipped = Partial<Record<StoreCategory, string | null>>;
type Scope = LookScope;
type Section = "all" | "tees" | "profile" | "car" | "crew" | "owned";

export interface OwnedCrewOption {
  id: string;
  name: string;
  equipped: Equipped;
  logoUrl: string | null;
  photoUrl: string | null;
}

/** The shop's tabs: by where a thing shows up, short enough to all fit
 * across a phone. */
const SECTIONS: { id: Section; label: string }[] = [
  { id: "all", label: "All" },
  { id: "tees", label: "Tees" },
  { id: "profile", label: "Profile" },
  { id: "car", label: "Car" },
  { id: "crew", label: "Crew" },
  { id: "owned", label: "Owned" },
];

/** Each area's cosmetics, in the order their groups are shown. */
const AREA_CATEGORIES: Record<"profile" | "car" | "crew", StoreCategory[]> = {
  profile: ["name_color", "profile_background", "showcase_frame"],
  car: ["garage_backdrop", "vehicle_name_color"],
  crew: ["crew_name_color", "crew_banner", "crew_frame"],
};

/** A group's heading: what it is, and where it shows. */
const GROUP_INFO: Partial<Record<StoreCategory, { title: string; note: string }>> = {
  name_color: { title: "Name colors", note: "Your name, everywhere it shows" },
  profile_background: { title: "Backgrounds", note: "Behind the top of your profile" },
  showcase_frame: { title: "Showcase frames", note: "Round your pinned achievement" },
  garage_backdrop: { title: "Garage backdrops", note: "Behind your cars in the garage" },
  vehicle_name_color: { title: "Nameplate colors", note: "Your car's name on its page" },
  crew_name_color: { title: "Crew name colors", note: "Your crew's name" },
  crew_banner: { title: "Crew banners", note: "Edges your crew's card" },
  crew_frame: { title: "Crew badge frames", note: "Round your crew's logo" },
};

/** Which tab a category lives under. */
function areaOf(category: StoreCategory): Section {
  return (Object.keys(AREA_CATEGORIES) as ("profile" | "car" | "crew")[]).find((a) => AREA_CATEGORIES[a].includes(category)) ?? "profile";
}

/** One headed group of products: a shelf on All, a grid in a tab. */
interface Group {
  id: string;
  title: string;
  note?: string;
  products: Product[];
  /** The tab its "See all" opens. */
  area: Section;
}

/** Every cosmetic sold here (garage backdrops are bought per car in the
 * Garage Editor, so they're not). */
const COSMETIC_CATEGORIES: StoreCategory[] = ["name_color", "vehicle_name_color", "garage_backdrop", "profile_background", "showcase_frame", "crew_name_color", "crew_banner", "crew_frame"];
const CREW_CATEGORIES = new Set<StoreCategory>(["crew_name_color", "crew_banner", "crew_frame"]);

const LOOK_SLOTS: Record<Scope, { text: StoreCategory; background?: StoreCategory; ring?: StoreCategory }> = {
  profile: { text: "name_color", background: "profile_background", ring: "showcase_frame" },
  garage: { text: "vehicle_name_color", background: "garage_backdrop" },
  crew: { text: "crew_name_color", background: "crew_banner", ring: "crew_frame" },
};

type Product =
  | { kind: "tee"; key: string; design: TeeDesign }
  | { kind: "decal"; key: string; offer: DecalOffer }
  | { kind: "poster"; key: string; offer: PosterOffer }
  | { kind: "cosmetic"; key: string; item: StoreItem };

const searchText = (p: Product): string =>
  p.kind === "tee"
    ? `${p.design.name} tee shirt ${p.design.colors.map((c) => TEE_COLOR_INFO[c].label).join(" ")}${p.design.womens ? ` womens women's ladies ${p.design.womens.colors.map((c) => TEE_COLOR_INFO[c].label).join(" ")}` : ""}${p.design.crop ? ` crop top cropped boxy ${p.design.crop.colors.map((c) => TEE_COLOR_INFO[c].label).join(" ")}` : ""}${p.design.endsAt ? " limited drop" : ""}`
    : p.kind === "decal"
      ? `${RANK_LABELS[p.offer.tier]} rank decal sticker ${p.offer.carName}`
      : p.kind === "poster"
        ? `build poster print ${p.offer.carName}`
        : `${p.item.name} ${STORE_CATEGORY_LABELS[p.item.category]}`;

/**
 * The shop. A header (search, points, shortcuts), featured promos, then
 * tabs by where things show up. All is a shelf per kind of thing; the
 * other tabs lay each kind out as an even grid under its own heading.
 * Tapping anything opens its own sheet: a 3D tee to spin, the decal on
 * your car, the poster, or a cosmetic tried on your own profile.
 */
export function ShopHome({
  userId,
  initialBalance,
  initialOwnedItemIds,
  profilePreviewLabel,
  profileEquipped,
  garagePreviewLabel,
  garageEquipped,
  previewMedia,
  crews,
  isFounder = false,
  packsEnabled,
  week,
  decals,
  posters,
  decalPriceCents,
  showTees,
  orders,
  banner,
}: {
  userId: string;
  initialBalance: number;
  initialOwnedItemIds: string[];
  profilePreviewLabel: string;
  profileEquipped: Equipped;
  garagePreviewLabel: string;
  garageEquipped: Equipped;
  /** The viewer's avatar, car photo and pinned achievement, for the previews. */
  previewMedia: Pick<PreviewMedia, "avatarUrl" | "carPhotoUrl" | "showcaseAchievementId">;
  crews: OwnedCrewOption[];
  isFounder?: boolean;
  packsEnabled: boolean;
  week: number;
  /** Rank decals the viewer's cars earned (empty while decals are off). */
  decals: DecalOffer[];
  /** Build posters the viewer's cars can have (empty while posters are off). */
  posters: PosterOffer[];
  decalPriceCents: number;
  showTees: boolean;
  orders: ShopOrder[];
  /** A promo shown under the title and shortcuts (the share bonus). */
  banner?: ReactNode;
}) {
  const params = useSearchParams();
  const teeOrdered = params.get("tee") === "ordered";
  // Back from a canceled checkout (/store?tee=bag): the bag opens again.
  const [bagOpen, setBagOpen] = useState(showTees && params.get("tee") === "bag");
  const bag = useTeeBag();
  const bagSize = showTees ? bagCount(bag) : 0;
  // The order went through, so the bag it came from is done.
  useEffect(() => {
    if (teeOrdered) teeBag.clear();
  }, [teeOrdered]);
  // A notification's link (/store?tee=sunset) opens that tee's sheet.
  const linkedTee = showTees ? (teeById(params.get("tee") ?? "") ?? null) : null;
  const openTee = linkedTee && teeOnSale(linkedTee) ? linkedTee : null;
  const [balance, setBalance] = useState(initialBalance);
  const [owned, setOwned] = useState(new Set(initialOwnedItemIds));
  // When the page refreshes (a purchase revalidates it, Coins bought in
  // the app), take the server's balance and owned items, keeping the
  // open tab and sheet where they are.
  const ownedKey = initialOwnedItemIds.join(",");
  const [fromServer, setFromServer] = useState({ balance: initialBalance, ownedKey });
  if (fromServer.balance !== initialBalance || fromServer.ownedKey !== ownedKey) {
    setFromServer({ balance: initialBalance, ownedKey });
    setBalance(initialBalance);
    setOwned(new Set(initialOwnedItemIds));
  }
  const [equipped, setEquipped] = useState<Equipped>({ ...profileEquipped, ...garageEquipped, ...(crews[0]?.equipped ?? {}) });
  const [selectedCrewId, setSelectedCrewId] = useState<string | null>(crews[0]?.id ?? null);
  const [section, setSection] = useState<Section>(teeOrdered || openTee ? "tees" : "all");
  const [query, setQuery] = useState("");
  const [walletOpen, setWalletOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  // Each kind of sheet keeps its item after closing, so it can slide away.
  const [cosmetic, setCosmetic] = useState<StoreItem | null>(null);
  const [cosmeticOpen, setCosmeticOpen] = useState(false);
  const [tee, setTee] = useState<TeeDesign | null>(openTee);
  const [teeOpen, setTeeOpen] = useState(openTee !== null);
  // A limited drop leads the tee promo while it lasts.
  const liveTees = teesOnSale();
  const teeDrop = liveTees.find((d) => d.endsAt) ?? null;
  const [decal, setDecal] = useState<DecalOffer | null>(null);
  const [decalOpen, setDecalOpen] = useState(false);
  const [poster, setPoster] = useState<PosterOffer | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  const selectedCrew = crews.find((c) => c.id === selectedCrewId) ?? null;
  const media: PreviewMedia = { ...previewMedia, crewLogoUrl: selectedCrew?.logoUrl ?? null, crewPhotoUrl: selectedCrew?.photoUrl ?? null };
  const labels: Record<Scope, string> = { profile: profilePreviewLabel, garage: garagePreviewLabel, crew: selectedCrew?.name ?? "Your Crew" };
  const featured = featuredItem(["name_color", "profile_background", "showcase_frame"], week);
  const activeOrders = orders.filter((o) => o.status !== "problem").length;

  function lookFor(scope: Scope, tryOn: StoreItem | null = null): Look {
    const slots = LOOK_SLOTS[scope];
    const pick = (category?: StoreCategory) => {
      if (!category) return null;
      if (tryOn && tryOn.category === category) return tryOn;
      const id = equipped[category];
      return id ? (getStoreItem(id) ?? null) : null;
    };
    return { text: pick(slots.text), background: pick(slots.background), ring: pick(slots.ring) };
  }

  function buy(item: StoreItem) {
    const previousBalance = balance;
    setError(null);
    setPendingId(item.id);
    setBalance((b) => b - item.price);
    setOwned((prev) => new Set(prev).add(item.id));
    startTransition(async () => {
      const result = await purchaseItemAction(item.id);
      if (result.error) {
        setBalance(previousBalance);
        setOwned((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
        setError(result.error);
      }
      setPendingId(null);
    });
  }

  function equip(item: StoreItem) {
    const isEquipped = equipped[item.category] === item.id;
    const previous = equipped[item.category] ?? null;
    const nextId = isEquipped ? null : item.id;
    if (CREW_CATEGORIES.has(item.category) && !selectedCrewId) {
      setError("Create a crew to wear crew cosmetics.");
      return;
    }
    const action = CREW_CATEGORIES.has(item.category) ? equipCrewItemAction.bind(null, selectedCrewId!) : equipItemAction;
    setError(null);
    setPendingId(item.id);
    setEquipped((prev) => ({ ...prev, [item.category]: nextId }));
    startTransition(async () => {
      const result = await action(item.category, nextId);
      if (result.error) {
        setEquipped((prev) => ({ ...prev, [item.category]: previous }));
        setError(result.error);
      }
      setPendingId(null);
    });
  }

  function selectCrew(crewId: string) {
    setSelectedCrewId(crewId);
    const crew = crews.find((c) => c.id === crewId);
    if (crew) setEquipped((prev) => ({ ...prev, ...crew.equipped }));
  }

  // Where to scroll once the tab just opened has rendered.
  const scrollTarget = useRef<string | null>(null);
  useEffect(() => {
    if (scrollTarget.current === null) return;
    const id = scrollTarget.current;
    scrollTarget.current = null;
    const target = (id && document.getElementById(`shop-group-${id}`)) || tabsRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /** Opens a tab, at one of its groups when given one. */
  function goTo(next: Section, groupId?: string) {
    scrollTarget.current = groupId ?? "";
    setSection(next);
    setQuery("");
  }

  function open(p: Product) {
    if (p.kind === "tee") {
      setTee(p.design);
      setTeeOpen(true);
    } else if (p.kind === "decal") {
      setDecal(p.offer);
      setDecalOpen(true);
    } else if (p.kind === "poster") {
      setPoster(p.offer);
      setPosterOpen(true);
    } else {
      // A failed buy or equip from an earlier sheet isn't about this one.
      if (cosmetic?.id !== p.item.id) setError(null);
      setCosmetic(p.item);
      setCosmeticOpen(true);
    }
  }

  // Everything for sale, in shop order.
  const all = useMemo<Product[]>(() => {
    const tees: Product[] = showTees ? teesOnSale().map((design) => ({ kind: "tee", key: `tee:${design.id}`, design })) : [];
    const car: Product[] = [
      ...decals.map((offer): Product => ({ kind: "decal", key: `decal:${offer.vehicleId}`, offer })),
      ...posters.map((offer): Product => ({ kind: "poster", key: `poster:${offer.vehicleId}`, offer })),
    ];
    const cosmetics: Product[] = COSMETIC_CATEGORIES.flatMap((c) => listStoreItemsByCategory(c, { includeFounderOnly: isFounder })).map(
      (item): Product => ({ kind: "cosmetic", key: `item:${item.id}`, item }),
    );
    return [...tees, ...car, ...cosmetics];
  }, [showTees, decals, posters, isFounder]);

  const [hideOwned, setHideOwned] = useState(false);

  // What the current tab (or search) shows, as headed groups.
  const groups = useMemo<Group[]>(() => {
    const isOwned = (p: Product) => p.kind === "cosmetic" && owned.has(p.item.id);
    const cosmeticsIn = (category: StoreCategory) =>
      all
        .filter((p): p is Extract<Product, { kind: "cosmetic" }> => p.kind === "cosmetic" && p.item.category === category)
        // Cheapest first; streak rewards and founder pieces (not for sale) after.
        .sort(
          (a, b) =>
            Number(Boolean(a.item.streakOnly || a.item.founderOnly)) - Number(Boolean(b.item.streakOnly || b.item.founderOnly)) ||
            a.item.price - b.item.price ||
            a.item.name.localeCompare(b.item.name),
        );
    const groupFor = (category: StoreCategory, products: Product[]): Group => ({
      id: category,
      title: GROUP_INFO[category]?.title ?? STORE_CATEGORY_LABELS[category],
      note: GROUP_INFO[category]?.note,
      products,
      area: areaOf(category),
    });
    const tees = all.filter((p) => p.kind === "tee");
    const prints = all.filter((p) => p.kind === "decal" || p.kind === "poster");
    const teeGroup: Group = { id: "tees", title: "SORZA Tees", note: "Printed to order, shipped free in the US", products: tees, area: "tees" };
    const printGroup: Group = { id: "prints", title: "Decals & posters", note: "Made from your own car", products: prints, area: "car" };

    const q = query.trim().toLowerCase();
    if (q) return [{ id: "search", title: "Results", products: all.filter((p) => searchText(p).toLowerCase().includes(q)), area: "all" }];

    if (section === "all") {
      // Shelves: the best of each first, what you own last.
      const shelf = (products: Product[]) =>
        [...products].sort((a, b) => Number(isOwned(a)) - Number(isOwned(b)) || (a.kind === "cosmetic" && b.kind === "cosmetic" ? b.item.price - a.item.price : 0));
      return [
        teeGroup,
        printGroup,
        ...[...AREA_CATEGORIES.profile, ...AREA_CATEGORIES.car, ...AREA_CATEGORIES.crew].map((c) => groupFor(c, cosmeticsIn(c))),
      ]
        .map((g) => ({ ...g, products: shelf(g.products) }))
        .filter((g) => g.products.length > 0);
    }
    if (section === "tees") return [teeGroup];
    if (section === "owned") {
      return COSMETIC_CATEGORIES.map((c) => groupFor(c, cosmeticsIn(c).filter(isOwned))).filter((g) => g.products.length > 0);
    }
    const area = section as "profile" | "car" | "crew";
    const cosmetics = AREA_CATEGORIES[area].map((c) => groupFor(c, cosmeticsIn(c).filter((p) => !hideOwned || !isOwned(p))));
    return (area === "car" ? [printGroup, ...cosmetics] : cosmetics).filter((g) => g.products.length > 0);
  }, [all, section, query, owned, hideOwned]);
  const shownCount = groups.reduce((n, g) => n + g.products.length, 0);

  const bestDecal = decals[0] ?? null;
  const featureCount = Number(showTees && liveTees.length > 0) + Number(Boolean(featured)) + Number(Boolean(bestDecal || posters[0]));

  return (
    <div className="flex flex-col">
      {/* The header: title and orders, the wallet, search. */}
      <header>
        <PointsWallet
          title={<h1 className="text-[2.125rem] font-bold leading-none tracking-[-0.03em] sm:text-[2.75rem]">Shop</h1>}
          trailing={
            <div className="flex items-center gap-2">
            {showTees && (
              <button
                type="button"
                onClick={() => setBagOpen(true)}
                aria-label={bagSize > 0 ? `Bag, ${bagSize} ${bagSize === 1 ? "shirt" : "shirts"}` : "Bag"}
                className="pressable relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-foreground/[0.06]"
              >
                <ShoppingBagIcon className="h-5 w-5" />
                {bagSize > 0 && (
                  <span className="numeral absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[0.6875rem] font-bold leading-none text-accent-foreground ring-2 ring-background">
                    {bagSize}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              aria-label={activeOrders > 0 ? `Orders, ${activeOrders} in progress` : "Orders"}
              className="pressable relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-foreground/[0.06]"
            >
              <PackageIcon className="h-5 w-5" />
              {activeOrders > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-background" />}
            </button>
            </div>
          }
          earnHref="/daily"
          balance={balance}
          userId={userId}
          packsEnabled={packsEnabled}
          open={walletOpen}
          onOpenChange={setWalletOpen}
        />

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="mt-3 flex h-11 items-center gap-2.5 rounded-full bg-foreground/[0.06] pl-4 pr-1 transition-shadow focus-within:ring-2 focus-within:ring-foreground/25"
        >
          <SearchIcon className="h-[18px] w-[18px] flex-shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tees, decals, colors"
            aria-label="Search the shop"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[1rem] outline-none placeholder:text-muted"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-foreground">
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </form>
      </header>

      {banner && <div className="mt-5">{banner}</div>}

      {teeOrdered && (
        <p className="mt-4 rounded-[16px] bg-[#34c759]/12 px-4 py-3 text-[0.875rem] font-medium text-[#34c759]" role="status">
          Order placed. Your shirts are printed to order and ship together. You&apos;ll get an email when they&apos;re on the way.
        </p>
      )}

      {/* Featured: each a big product shot with its name and price under
          it, swiped sideways. Hidden while searching. */}
      {!query && featureCount > 0 && (
        <div
          className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:gap-4 sm:overflow-visible sm:px-0"
          // Side by side on wider screens, one column per promo.
          style={{ gridTemplateColumns: `repeat(${featureCount}, minmax(0, 1fr))` }}
        >
          {showTees && liveTees.length > 0 && (
            <Feature
              only={featureCount === 1}
              eyebrow={teeDrop ? "Limited drop" : "New drop"}
              live={teeDrop !== null}
              title={teeDrop ? `${teeDrop.name} Tee` : "SORZA Tees"}
              sub={
                teeDrop?.endsAt ? (
                  <>
                    Ends in <DropCountdown endsAt={teeDrop.endsAt} /> · gone after {teeDropEndLabel(teeDrop)}
                  </>
                ) : (
                  "Heavy cotton, printed to order"
                )
              }
              price={<Price usd={TEE_FROM_CENTS} from />}
              onClick={() => {
                // A drop is one shirt: straight to it. Otherwise the range.
                if (teeDrop) {
                  setTee(teeDrop);
                  setTeeOpen(true);
                } else goTo("tees");
              }}
            >
              {teeDrop ? (
                <TeeStill design={teeDrop.id} alt={teeDrop.name} className="h-[90%] w-[90%]" />
              ) : (
                <span className="flex h-full w-full items-center justify-center">
                  {liveTees.slice(0, 2).map((d) => (
                    <TeeStill key={d.id} design={d.id} alt={d.name} className="h-[84%] w-[48%]" />
                  ))}
                </span>
              )}
            </Feature>
          )}
          {featured && (
            <Feature
              only={featureCount === 1}
              eyebrow="Featured this week"
              title={featured.name}
              sub={`${RARITY_LABEL[rarityFor(featured.price, featured.founderOnly, featured.streakOnly)]} ${STORE_CATEGORY_LABELS[featured.category].toLowerCase()}`}
              price={
                owned.has(featured.id) ? (
                  <span className="text-[0.875rem] font-semibold text-muted">Owned</span>
                ) : (
                  <CoinPrice amount={featured.price} />
                )
              }
              onClick={() => open({ kind: "cosmetic", key: featured.id, item: featured })}
              bare
            >
              <ItemTile item={featured} previewLabel={labels[scopeOf(featured.category)]} media={media} />
            </Feature>
          )}
          {(bestDecal || posters[0]) && (
            <Feature
              only={featureCount === 1}
              eyebrow="Made from your car"
              title={bestDecal ? "Rank decals & posters" : "Build posters"}
              sub="Printed to order, shipped free in the US"
              price={bestDecal ? <Price usd={decalPriceCents} from /> : null}
              onClick={() => goTo("car", "prints")}
            >
              {bestDecal ? (
                <StickerArt tier={bestDecal.tier} className="h-[62%] w-[62%]" />
              ) : (
                posters[0] && <PosterPrint offer={posters[0]} width={300} className="h-[80%]" />
              )}
            </Feature>
          )}
        </div>
      )}

      {/* Category tabs, pinned while you scroll the grid. */}
      <div
        ref={tabsRef}
        className="sticky z-[5] -mx-4 mt-7 border-b border-border bg-background/92 px-4 backdrop-blur-xl sm:mx-0 sm:px-0"
        // Pinned just under the app's top bar, not behind it.
        style={{ top: HEADER_HEIGHT, scrollMarginTop: HEADER_HEIGHT }}
      >
        <nav className="no-scrollbar flex gap-5 overflow-x-auto" aria-label="Shop sections">
          {SECTIONS.filter((s) => s.id !== "tees" || showTees).map((s) => {
            const active = !query && section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSection(s.id);
                  setQuery("");
                }}
                aria-current={active ? "true" : undefined}
                className={`relative flex min-h-11 flex-shrink-0 items-center text-[0.9375rem] font-semibold transition-colors ${
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {s.label}
                {active && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-foreground" />}
              </button>
            );
          })}
        </nav>
      </div>

      {section === "crew" && !query && crews.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {crews.map((crew) => (
            <button
              key={crew.id}
              type="button"
              onClick={() => selectCrew(crew.id)}
              className={`pressable flex-shrink-0 rounded-full px-3.5 py-1.5 text-[0.8125rem] font-semibold transition-colors ${
                selectedCrewId === crew.id ? "bg-foreground text-background" : "bg-foreground/[0.06] text-foreground/75"
              }`}
            >
              {crew.name}
            </button>
          ))}
        </div>
      )}

      {error && !cosmeticOpen && <p role="alert" className="mt-3 rounded-[14px] bg-danger/10 px-4 py-2.5 text-[0.875rem] text-danger">{error}</p>}

      {(section === "profile" || section === "car" || section === "crew") && !query && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            role="switch"
            aria-checked={hideOwned}
            onClick={() => setHideOwned((v) => !v)}
            className={`pressable rounded-full px-3.5 py-1.5 text-[0.8125rem] font-semibold transition-colors ${
              hideOwned ? "bg-foreground text-background" : "bg-foreground/[0.06] text-foreground/75"
            }`}
          >
            Hide owned
          </button>
        </div>
      )}

      {/* All: a shelf per kind, swiped sideways. Everywhere else: each
          group as an even grid under its heading. */}
      <div className="mt-2 flex flex-col">
        {groups.map((g) => {
          const shelf = section === "all" && !query;
          const card = (p: Product) => (
            <ProductCard
              key={p.key}
              product={p}
              owned={p.kind === "cosmetic" && owned.has(p.item.id)}
              equipped={p.kind === "cosmetic" && equipped[p.item.category] === p.item.id}
              featured={p.kind === "cosmetic" && p.item.id === featured?.id}
              previewLabel={p.kind === "cosmetic" ? labels[scopeOf(p.item.category)] : ""}
              media={media}
              decalPriceCents={decalPriceCents}
              showCategory={Boolean(query)}
              onOpen={() => open(p)}
            />
          );
          return (
            <section key={g.id} id={`shop-group-${g.id}`} className="mt-8 first:mt-5" style={{ scrollMarginTop: `calc(${HEADER_HEIGHT} + 3.5rem)` }}>
              {!query && (
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[1.25rem] font-bold leading-tight tracking-[-0.02em]">
                      {g.title}
                      <span className="numeral ml-2 text-[0.875rem] font-medium text-muted">{g.products.length}</span>
                    </h2>
                    {g.note && <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{g.note}</p>}
                  </div>
                  {shelf && g.products.length > 2 && (
                    <button
                      type="button"
                      onClick={() => goTo(g.area, g.id)}
                      aria-label={`See all ${g.title.toLowerCase()}`}
                      className="-my-2 -mr-1 flex min-h-11 flex-shrink-0 items-center gap-0.5 pl-3 text-[0.875rem] font-semibold text-foreground/70 hover:text-foreground"
                    >
                      See all
                      <ChevronRightIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
              {shelf ? (
                <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
                  {g.products.slice(0, 12).map((p) => (
                    <div key={p.key} className="w-[42%] max-w-[200px] flex-shrink-0 snap-start">
                      {card(p)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">{g.products.map(card)}</div>
              )}
            </section>
          );
        })}
      </div>
      {shownCount === 0 && (
        <div className="mt-6 flex flex-col items-center gap-2 py-10 text-center">
          <p className="text-[1rem] font-semibold">{query ? `Nothing matches "${query.trim()}"` : hideOwned ? "You own all of these" : "Nothing here yet"}</p>
          <p className="max-w-xs text-[0.875rem] text-muted">
            {query
              ? "Try another word, like tee, decal or a color."
              : section === "owned"
                ? "Cosmetics you buy or earn show up here."
                : hideOwned
                  ? "Turn off Hide owned to see them again."
                  : "Check back soon."}
          </p>
          {section === "crew" && crews.length === 0 && (
            <Link href="/crews/new" className="pressable mt-2 rounded-full bg-accent px-5 py-2.5 text-[0.875rem] font-semibold text-accent-foreground">
              Create a crew
            </Link>
          )}
        </div>
      )}

      {/* Sheets. */}
      {tee && (
        <TeeSheet
          key={tee.id}
          design={tee}
          open={teeOpen}
          onClose={() => setTeeOpen(false)}
          onViewBag={() => {
            setTeeOpen(false);
            setBagOpen(true);
          }}
        />
      )}
      {showTees && (
        <TeeBagSheet
          open={bagOpen}
          onClose={() => setBagOpen(false)}
          onBrowse={() => {
            setBagOpen(false);
            setSection("tees");
          }}
        />
      )}
      {/* Keyed per car: a size or view picked for one car's print
          mustn't carry over to another's (a poster size can be too big
          for the next car's photo). */}
      {decal && <DecalSheet key={decal.vehicleId} offer={decal} priceCents={decalPriceCents} open={decalOpen} onClose={() => setDecalOpen(false)} />}
      {poster && <PosterSheet key={poster.vehicleId} offer={poster} open={posterOpen} onClose={() => setPosterOpen(false)} />}
      <Sheet open={cosmeticOpen} onClose={() => setCosmeticOpen(false)} title={cosmetic ? STORE_CATEGORY_LABELS[cosmetic.category] : ""}>
        {cosmetic && (
          <ItemDetail
            item={cosmetic}
            scope={scopeOf(cosmetic.category)}
            label={labels[scopeOf(cosmetic.category)]}
            look={lookFor(scopeOf(cosmetic.category), cosmetic)}
            media={media}
            owned={owned.has(cosmetic.id)}
            equipped={equipped[cosmetic.category] === cosmetic.id}
            balance={balance}
            pending={pendingId === cosmetic.id}
            error={error}
            packsEnabled={packsEnabled}
            onBuy={() => buy(cosmetic)}
            onEquip={() => equip(cosmetic)}
            perCarHref={cosmetic.category === "garage_backdrop" ? "/garage/customize" : undefined}
            onGetPoints={() => {
              setCosmeticOpen(false);
              setWalletOpen(true);
            }}
          />
        )}
      </Sheet>
      <Sheet open={ordersOpen} onClose={() => setOrdersOpen(false)} title="Orders">
        <OrdersList orders={orders} />
      </Sheet>
    </div>
  );
}

/** A featured promo: the product big on its stage, then its name and
 * price under it, Apple Store style. The whole card is one tap. */
function Feature({
  eyebrow,
  live = false,
  title,
  sub,
  price,
  onClick,
  only = false,
  bare = false,
  children,
}: {
  eyebrow: string;
  /** A live drop: the eyebrow takes the accent. */
  live?: boolean;
  title: string;
  sub: ReactNode;
  price: ReactNode;
  onClick: () => void;
  /** The only promo: full width instead of a card in a carousel. */
  only?: boolean;
  /** The art brings its own background (a cosmetic worn on a profile). */
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`pressable flex flex-shrink-0 snap-start flex-col text-left sm:w-auto sm:max-w-none ${only ? "w-full" : "w-[86%] max-w-[400px]"}`}
    >
      <span
        className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[22px] ${bare ? "bg-surface" : PRODUCT_STAGE}`}
      >
        {bare ? <span className="absolute inset-0">{children}</span> : children}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.06]" />
      </span>
      <span className="mt-3 block w-full min-w-0 px-0.5">
        <span className={`flex items-center gap-1.5 truncate text-[0.6875rem] font-bold uppercase tracking-[0.1em] ${live ? "text-accent" : "text-muted"}`}>
          {live && <span aria-hidden className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent" />}
          {eyebrow}
        </span>
        <span className="mt-1 block truncate text-[1.25rem] font-bold leading-tight tracking-[-0.02em]">{title}</span>
        <span className="mt-0.5 block truncate text-[0.8125rem] text-muted">{sub}</span>
        {price && <span className="mt-2 flex">{price}</span>}
      </span>
    </button>
  );
}

/** A price in SORZA Coins: the coin, then the amount. */
function CoinPrice({ amount, size = "md" }: { amount: number; size?: "sm" | "md" }) {
  return (
    <span className={`numeral flex items-center gap-1 font-bold ${size === "sm" ? "text-[0.9375rem]" : "text-[1.0625rem]"}`}>
      <PointsIcon className={size === "sm" ? "h-4 w-4" : "h-[1.125rem] w-[1.125rem]"} />
      {amount.toLocaleString()}
    </span>
  );
}

function ProductCard({
  product,
  owned,
  equipped,
  featured,
  previewLabel,
  media: previewMedia,
  decalPriceCents,
  showCategory = false,
  onOpen,
}: {
  product: Product;
  owned: boolean;
  equipped: boolean;
  featured: boolean;
  previewLabel: string;
  media: PreviewMedia;
  decalPriceCents: number;
  /** Say what kind of cosmetic it is (search, where kinds are mixed). */
  showCategory?: boolean;
  onOpen: () => void;
}) {
  let media: React.ReactNode;
  let title: string;
  let price: React.ReactNode;
  let meta: React.ReactNode = null;

  if (product.kind === "tee") {
    title = `${product.design.name} Tee`;
    media = (
      <span className={`absolute inset-0 flex items-center justify-center ${PRODUCT_STAGE}`}>
        <TeeStill design={product.design.id} alt={title} className="h-[86%] w-[86%]" />
      </span>
    );
    price = <Price usd={TEE_FROM_CENTS} />;
    // Free shipping is said once, in the tees' heading; a drop says when it ends.
    meta = product.design.endsAt ? (
      <span className="truncate font-semibold text-accent">
        Ends in <DropCountdown endsAt={product.design.endsAt} />
      </span>
    ) : (
      <span className="truncate text-muted">Heavy cotton</span>
    );
  } else if (product.kind === "decal") {
    title = `${RANK_LABELS[product.offer.tier]} rank decal`;
    media = (
      <span className={`absolute inset-0 flex items-center justify-center ${PRODUCT_STAGE}`}>
        <StickerArt tier={product.offer.tier} className="h-[66%] w-[66%]" />
      </span>
    );
    price = <Price usd={decalPriceCents} />;
    meta = <span className="truncate text-muted">{product.offer.carName} · Free shipping</span>;
  } else if (product.kind === "poster") {
    title = "Build poster";
    media = (
      <span className={`absolute inset-0 flex items-center justify-center ${PRODUCT_STAGE}`}>
        <PosterPrint offer={product.offer} className="h-[80%]" />
      </span>
    );
    const sharp = product.offer.products.filter((p) => p.sharp).map((p) => p.priceCents);
    price = sharp.length > 0 ? <Price usd={Math.min(...sharp)} from /> : <span className="text-[0.75rem] text-muted">Photo too small</span>;
    meta = <span className="truncate text-muted">{product.offer.carName} · Free shipping</span>;
  } else {
    const item = product.item;
    // Every cosmetic is shown worn (look-preview).
    title = item.name;
    const rarity = rarityFor(item.price, item.founderOnly, item.streakOnly);
    media = (
      <span className="absolute inset-0">
        <ItemTile item={item} previewLabel={previewLabel} media={previewMedia} />
      </span>
    );
    meta = (
      <span className="truncate">
        <span className="tone-text font-semibold" style={{ "--tone": RARITY_COLOR[rarity] } as CSSProperties}>
          {RARITY_LABEL[rarity]}
        </span>
        {showCategory && <span className="text-muted"> · {GROUP_INFO[item.category]?.title ?? STORE_CATEGORY_LABELS[item.category]}</span>}
      </span>
    );
    price = owned ? (
      <span className="flex items-center gap-1 text-[0.875rem] font-semibold text-muted">
        {equipped && <CheckIcon className="h-3.5 w-3.5 text-accent" />}
        {equipped ? "Wearing" : "Owned"}
      </span>
    ) : item.streakOnly ? (
      <span className="flex items-center gap-1 text-[0.8125rem] font-semibold text-muted">
        <FlameIcon className="h-3.5 w-3.5" style={{ color: RARITY_COLOR.streak }} />
        Streak garage
      </span>
    ) : (
      <CoinPrice amount={item.price} size="sm" />
    );
  }

  return (
    <button type="button" onClick={onOpen} className="pressable flex h-full w-full flex-col text-left">
      <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-[18px] bg-surface">
        {media}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-[inherit] ring-inset ${equipped ? "ring-2 ring-accent" : "ring-1 ring-white/[0.06]"}`}
        />
        {featured && (
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-[0.08em] text-white backdrop-blur-md">Featured</span>
        )}
        {owned && (
          <span
            aria-hidden
            className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full ${equipped ? "bg-accent text-white" : "bg-black/60 text-white backdrop-blur-md"}`}
          >
            <CheckIcon className="h-3.5 w-3.5" />
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col px-0.5 pt-2.5">
        <span className="line-clamp-1 text-[0.875rem] font-semibold leading-snug">{title}</span>
        {meta && <span className="mt-0.5 flex min-w-0 text-[0.75rem]">{meta}</span>}
        <span className="mt-auto flex items-baseline pt-1.5">{price}</span>
      </span>
    </button>
  );
}

function Price({ usd, from }: { usd: number; from?: boolean }) {
  const [dollars, cents] = (usd / 100).toFixed(2).split(".");
  return (
    <span className="numeral flex items-baseline font-bold">
      {from && <span className="mr-1 text-[0.75rem] font-medium text-muted">From</span>}
      <span className="text-[0.75rem]">$</span>
      <span className="text-[1.0625rem] leading-none">{dollars}</span>
      <span className="text-[0.75rem]">.{cents}</span>
    </span>
  );
}

const ORDER_STATUS: Record<ShopOrder["status"], { label: string; color: string }> = {
  processing: { label: "Processing", color: "#ffd60a" },
  printing: { label: "Sent to printer", color: "#34c759" },
  problem: { label: "Needs attention", color: "#ff453a" },
};

function OrdersList({ orders }: { orders: ShopOrder[] }) {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <PackageIcon className="h-8 w-8 text-muted" />
        <p className="text-[0.9375rem] font-semibold">No orders yet</p>
        <p className="max-w-xs text-[0.8125rem] text-muted">Tees, decals and posters you order show up here.</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col pb-2">
      {orders.map((o) => (
        <li key={o.id} className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] bg-foreground/[0.06]">
            {o.kind === "tee" ? <ShoppingBagIcon className="h-5 w-5" /> : o.kind === "decal" ? <GemIcon className="h-5 w-5" /> : <StarIcon className="h-5 w-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-semibold">{o.title}</span>
            <span className="block truncate text-[0.75rem] text-muted">
              {o.detail ? `${o.detail} · ` : ""}
              {new Date(o.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {formatUsd(o.amountCents)}
            </span>
          </span>
          <span className="flex flex-shrink-0 items-center gap-1.5 text-[0.75rem] font-semibold" style={{ color: ORDER_STATUS[o.status].color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: ORDER_STATUS[o.status].color }} />
            {ORDER_STATUS[o.status].label}
          </span>
        </li>
      ))}
      {orders.some((o) => o.status === "problem") && (
        <p className="px-1 pt-1 text-[0.75rem] text-muted">
          Something went wrong with an order? <Link href="/legal/support" className="font-semibold text-accent">Contact support</Link> and we&apos;ll sort it.
        </p>
      )}
    </ul>
  );
}

/** The try-on sheet: the item on the viewer's own look, then the one
 * thing to do with it (buy, equip, or take off). */
function ItemDetail({
  item,
  scope,
  label,
  look,
  media,
  owned,
  equipped,
  balance,
  pending,
  error,
  packsEnabled,
  onBuy,
  onEquip,
  perCarHref,
  onGetPoints,
}: {
  item: StoreItem;
  scope: Scope;
  label: string;
  look: Look;
  media: PreviewMedia;
  owned: boolean;
  equipped: boolean;
  balance: number;
  pending: boolean;
  /** A failed buy or equip, shown in the sheet: the page's own copy sits
   * behind it. */
  error: string | null;
  packsEnabled: boolean;
  onBuy: () => void;
  onEquip: () => void;
  /** Worn per car rather than account-wide: owning it leads to where
   * you choose the car. */
  perCarHref?: string;
  onGetPoints: () => void;
}) {
  const rarity = rarityFor(item.price, item.founderOnly, item.streakOnly);
  const short = item.price - balance;
  const kind = CATEGORY_KIND[item.category];
  return (
    <div className="flex flex-col gap-4 pb-1">
      {/* Tried on with everything else they already wear. */}
      <div className={`relative w-full overflow-hidden rounded-[22px] ring-1 ring-white/[0.06] ${scope === "profile" ? "h-[232px]" : "aspect-[16/10]"}`}>
        <LookPreview scope={scope} label={label} look={look} media={media} size="lg" />
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[1.375rem] font-bold leading-tight tracking-[-0.02em]">
            {kind === "text" ? <StyledName item={item}>{item.name}</StyledName> : item.name}
          </p>
          <p className="tone-text mt-1 text-[0.75rem] font-bold uppercase tracking-[0.1em]" style={{ "--tone": RARITY_COLOR[rarity] } as CSSProperties}>
            {RARITY_LABEL[rarity]} · {kind === "text" ? "Color" : kind === "background" ? "Background" : "Frame"}
          </p>
        </div>
        {!owned && !item.streakOnly && (
          <p className="numeral flex flex-shrink-0 items-center gap-1.5 text-[1.375rem] font-bold">
            <PointsIcon className="h-[1.125rem] w-[1.125rem]" />
            {item.price.toLocaleString()}
          </p>
        )}
      </div>
      {owned && perCarHref ? (
        <Link href={perCarHref} className="pressable flex h-12 w-full items-center justify-center rounded-full bg-accent text-[0.9375rem] font-semibold text-accent-foreground">
          Put it on a car
        </Link>
      ) : owned ? (
        <button
          type="button"
          disabled={pending}
          onClick={onEquip}
          className={`pressable flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.9375rem] font-semibold disabled:opacity-60 ${
            equipped ? "bg-foreground/[0.08] text-foreground" : "bg-accent text-accent-foreground"
          }`}
        >
          {equipped && <CheckIcon className="h-4 w-4 text-accent" />}
          {equipped ? "Wearing it. Tap to take off" : "Wear it"}
        </button>
      ) : item.streakOnly ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-[0.875rem] text-muted">
            Can&apos;t be bought. Only found in streak garages: open SORZA every day and each day&apos;s Pulse has a
            garage to open.
          </p>
          <Link href="/garage?pulse=1" className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground/[0.08] text-[0.9375rem] font-semibold">
            <FlameIcon className="h-4 w-4" style={{ color: RARITY_COLOR.streak }} />
            See your streak
          </Link>
        </div>
      ) : short <= 0 ? (
        <button
          type="button"
          disabled={pending}
          onClick={onBuy}
          className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-[0.9375rem] font-semibold text-accent-foreground disabled:opacity-60"
        >
          Buy for <PointsIcon className="h-[1.125rem] w-[1.125rem]" /> <span className="numeral">{item.price.toLocaleString()}</span>
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="numeral text-center text-[0.8125rem] text-muted">
            You have <span className="font-semibold text-foreground">{balance.toLocaleString()}</span> Coins. You need{" "}
            <span className="font-semibold text-foreground">{short.toLocaleString()}</span> more.
          </p>
          {packsEnabled ? (
            <button type="button" onClick={onGetPoints} className="pressable flex h-12 w-full items-center justify-center rounded-full bg-accent text-[0.9375rem] font-semibold text-accent-foreground">
              Get SORZA Coins
            </button>
          ) : (
            <Link href="/daily" className="pressable flex h-12 w-full items-center justify-center rounded-full bg-foreground/[0.08] text-[0.9375rem] font-semibold">
              Earn SORZA Coins in Sorza Daily
            </Link>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="-mt-1 text-center text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
