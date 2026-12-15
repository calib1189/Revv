"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  generateBuildRatingAction,
  confirmBuildRatingAction,
  discardPendingRatingAction,
} from "@/features/garage/rating-actions";
import { AiDisclosure } from "@/features/garage/ai-disclosure";
import { ShareScoreButton, TikTokShareButton } from "@/features/garage/vehicle-share-button";
import { RatingReveal } from "@/features/garage/rating-reveal";
import { DecalSheet, type DecalOffer } from "@/features/decals/decal-sheet";
import type { RankTier } from "@/lib/rating/rank";
import { Sheet } from "@/components/ui/sheet";
import { RERATE_POINTS, formatWait } from "@/lib/rating/rerate";
import { ScoreHero, ScoreReasons } from "@/features/garage/score-hero";
import { MissingShotsPrompt } from "@/features/garage/missing-shots-prompt";
import { RatingBreakdownTrigger, type RatingHistoryPoint } from "@/features/garage/rating-breakdown-modal";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { requestAppReviewAfterRating } from "@/lib/native/app-review";
import { ChevronRightIcon, UsersIcon } from "@/components/ui/icons";
import { SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import type { BuildRating, BuildRatingSubscores } from "@/lib/providers/rating-provider";
import type { RankPosition } from "@/lib/rating/rank-position";
import type { VehicleKind } from "@/lib/vehicles/category";

export function RateBuildPanel({
  vehicleId,
  currentScore,
  currentBonus = 0,
  currentStrengths,
  currentLimitingFactors,
  currentSubscores,
  topPercent,
  ratingHistory,
  rankPosition,
  rankBoard = null,
  shareText,
  cardUrl,
  refUsername,
  tiktokBonusClaimed = true,
  savedPending,
  hasPhotos,
  autoStart = false,
  rerate = null,
  decal = null,
  kind = "car",
  crew,
}: {
  vehicleId: string;
  /** Bike, truck or car: how the score's categories are labelled. */
  kind?: VehicleKind;
  /** What goes out with the link when the owner shares their score. */
  shareText: string;
  /** The build's trading card image, shared along with the link. */
  cardUrl?: string;
  /** The owner's username: their shares count as invites. */
  refUsername?: string;
  /** Whether this car's one-time TikTok share bonus is already paid. */
  tiktokBonusClaimed?: boolean;
  currentScore: number | null;
  /** The community part of currentScore (battle wins, star ratings). */
  currentBonus?: number;
  currentStrengths: string | null;
  currentLimitingFactors: string | null;
  currentSubscores: BuildRatingSubscores | null;
  topPercent: number | null;
  ratingHistory: RatingHistoryPoint[];
  rankPosition: RankPosition | null;
  /** The board that rank is on, when it isn't the main one (an ATV ranks
   * on the ATVs & UTVs board only). */
  rankBoard?: { href: string; label: string } | null;
  /** A rating generated earlier but never saved. It stays on the server
   * (and counts toward the 24h limit), so it's offered again here rather
   * than leaving "rate again in 23h" as the only thing they can see. */
  savedPending: BuildRating | null;
  /** The AI rates from photos; without one, point at adding a photo. */
  hasPhotos: boolean;
  /** Start the (free, first) rating as soon as the page opens — set when
   * someone arrives from adding a car or a "get your score" link
   * (?score=1). The page only sets it when a rating can actually run. */
  autoStart?: boolean;
  /** What the next rating costs in points (0 when it's free: a first
   * rating, or an admin), when the cheaper re-rate opens (null if it's
   * open now), and the owner's points. */
  rerate?: { freeAt: string | null; balance: number; cost: number } | null;
  /** Set when this car can have a rank decal (the owner's, approved,
   * decals switched on): the reveal then offers the rank just earned. */
  decal?: { carName: string; photoUrl: string | null; priceCents: number } | null;
  /** The owner's crew, where this score counts (null: in no crew, so the
   * row points them at one). Left out entirely when it isn't their car. */
  crew?: { id: string; name: string } | null;
}) {
  const router = useRouter();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [pending, setPending] = useState<BuildRating | null>(savedPending);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Opens the moment "Rate my build" is tapped, not once the response
  // arrives — the reveal's own charging stage is what covers the real
  // network latency, so it needs to be on screen before that latency
  // even starts. revealResult stays null until the API call actually
  // resolves; the reveal component charges for as long as that takes.
  const [isRevealing, setIsRevealing] = useState(false);
  const [revealResult, setRevealResult] = useState<BuildRating | null>(null);
  // A re-rate of an unchanged build that came back lower: the saved
  // score stands, and the reveal says so.
  const [held, setHeld] = useState(false);
  const [decalOffer, setDecalOffer] = useState<DecalOffer | null>(null);
  const [rerateOpen, setRerateOpen] = useState(false);

  // Runs once per arrival. The ?score=1 is dropped from the address
  // first, so a refresh or a back-swipe to this page doesn't rate again.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStarted.current) return;
    autoStarted.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("score");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    void handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // A rating that costs points asks first, with the price and the
  // owner's balance; a free one (the first, or an admin's) just runs.
  function handleRerate() {
    if (rerate && rerate.cost > 0) setRerateOpen(true);
    else void handleGenerate();
  }

  async function handleGenerate(pointsShown?: number) {
    setRerateOpen(false);
    setError(null);
    setPending(null);
    setRevealResult(null);
    setHeld(false);
    setIsGenerating(true);
    setIsRevealing(true);
    try {
      const result = await generateBuildRatingAction(vehicleId, { pointsShown });
      if (result.error) {
        setError(result.error);
        setIsRevealing(false);
      } else if (result.data) {
        setHeld(result.held === true);
        setRevealResult(result.data);
      }
    } catch {
      setError("Couldn't rate that build. Try again.");
      setIsRevealing(false);
    } finally {
      setIsGenerating(false);
    }
  }

  // Only once the reveal has actually played through does the existing
  // "New rating" card (strengths/limiting factors, Show this rating/
  // Discard) take over — the reveal is a moment in front of that card,
  // not a replacement for the review step it already had.
  // The score is already saved by the time the reveal finishes; this
  // just reloads the page so the saved score and rank show.
  function handleRevealDone() {
    setIsRevealing(false);
    if (!revealResult) return;
    if (revealResult.isMock) {
      setPending(revealResult);
    } else {
      router.refresh();
      requestAppReviewAfterRating(revealResult.score);
    }
  }

  // From the reveal's decal row: close the reveal (saving the score's
  // page refresh as usual) and open that rank's decal over the car page.
  function handleRevealDecal(tier: RankTier) {
    const score = revealResult?.score;
    handleRevealDone();
    if (!decal || score == null) return;
    setDecalOffer({ vehicleId, tier, score, carName: decal.carName, photoUrl: decal.photoUrl });
  }

  const rerateSheet = rerate && rerate.cost > 0 && (
    <RerateSheet
      open={rerateOpen}
      onClose={() => setRerateOpen(false)}
      rated={currentScore != null}
      freeAt={rerate.freeAt}
      balance={rerate.balance}
      cost={rerate.cost}
      onPay={() => void handleGenerate(rerate.cost)}
    />
  );

  const revealDecal = decal ? { priceCents: decal.priceCents, onOpen: handleRevealDecal } : null;
  const decalSheet = decalOffer && decal && (
    <DecalSheet offer={decalOffer} priceCents={decal.priceCents} open onClose={() => setDecalOffer(null)} />
  );

  async function handleConfirm() {
    if (!pending) return;
    setIsConfirming(true);
    setError(null);
    try {
      // pending here is only ever used to render the "New rating"
      // preview card below — the actual save reads the server's own
      // stored copy of this same rating, not these values (see
      // confirmBuildRatingAction's doc comment).
      const result = await confirmBuildRatingAction(vehicleId);
      if (result.error) {
        setError(result.error);
      } else {
        setPending(null);
        router.refresh();
      }
    } catch {
      setError("Couldn't save that rating. Check your connection and try again.");
    } finally {
      setIsConfirming(false);
    }
  }

  async function handleDiscard() {
    setIsDiscarding(true);
    setError(null);
    try {
      const result = await discardPendingRatingAction(vehicleId);
      if (result.error) setError(result.error);
      else setPending(null);
    } catch {
      setError("Couldn't discard that rating. Check your connection and try again.");
    } finally {
      setIsDiscarding(false);
    }
  }

  if (pending) {
    return (
      <div className="glass-raised elev-2 rounded-[28px] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-[0.9375rem] font-semibold">{currentScore != null ? "Your new score" : "Your score is ready"}</p>
          {pending.isMock && (
            <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">
              Mock
            </span>
          )}
        </div>
        <ScoreHero score={pending.score} subscores={pending.subscores} kind={kind} caption="" />
        <p className="mt-4 text-[0.8125rem] leading-snug text-muted">
          {currentScore != null
            ? `Not saved yet. Your current score of ${currentScore.toFixed(2)} stays until you save this one.`
            : "Not saved yet. Save it to put your ride on the leaderboard."}
        </p>
        <ScoreReasons strengths={pending.strengths} limitingFactors={pending.limitingFactors} />
        {error && (
          <div className="mt-4">
            <Callout tone="danger">{error}</Callout>
          </div>
        )}
        <Button
          type="button"
          disabled={isConfirming || isDiscarding}
          onClick={handleConfirm}
          className="mt-5 h-12 w-full text-[1rem] font-semibold"
        >
          {isConfirming ? "Saving…" : "Save score"}
        </Button>
        {/* Only a re-rate can be turned down. On a first rating there's no
            older score to keep, so throwing it away only left the car
            unrated and locked out of rating for 24 hours. */}
        {currentScore != null && (
          <button
            type="button"
            disabled={isConfirming || isDiscarding}
            onClick={handleDiscard}
            className="mt-2 h-10 w-full text-[0.875rem] font-medium text-muted disabled:opacity-50"
          >
            {isDiscarding ? "Discarding…" : "Keep my current score"}
          </button>
        )}
      </div>
    );
  }

  if (currentScore != null) {
    return (
      <>
        {isRevealing && <RatingReveal result={revealResult} onDone={handleRevealDone} decal={revealDecal} kind={kind} landedLabel={held ? "Your score holds" : undefined} />}
        {decalSheet}
        <div>
          <RatingBreakdownTrigger
            kind={kind}
            score={currentScore}
            subscores={currentSubscores}
            topPercent={topPercent}
            history={ratingHistory}
            className="pressable block w-full rounded-[20px] text-left"
          >
            <ScoreHero
              score={currentScore}
              bonus={currentBonus}
              subscores={currentSubscores}
              kind={kind}
              topPercent={topPercent}
            />
          </RatingBreakdownTrigger>

          {(rankPosition || crew !== undefined) && (
            // Where the score counts: the board first, then the crew. One
            // grouped surface, a hairline between the two.
            <div className="glass-raised elev-1 mt-6 overflow-hidden rounded-[22px]">
              {rankPosition && (
                <Link
                  href={rankBoard?.href ?? "/leaderboard"}
                  className="flex min-h-[64px] items-center gap-4 px-4 py-3 transition-colors active:bg-foreground/[0.06]"
                >
                  <span className="numeral w-14 flex-shrink-0 text-[1.75rem] font-bold leading-none tracking-[-0.04em]">
                    #{rankPosition.rank}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-semibold">{rankBoard?.label ?? "On the leaderboard"}</span>
                    <span className="numeral mt-0.5 block text-[0.8125rem] text-muted">
                      {rankPosition.gapToNext != null
                        ? `${rankPosition.gapToNext.toFixed(2)} points to pass #${rankPosition.rank - 1}`
                        : "Nobody's ahead of you"}
                    </span>
                  </span>
                  <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
                </Link>
              )}
              {crew !== undefined && (
                <Link
                  href={crew ? `/crews/${crew.id}` : "/crews"}
                  className={`relative flex min-h-[64px] items-center gap-4 px-4 py-3 transition-colors active:bg-foreground/[0.06] ${
                    rankPosition ? "before:absolute before:left-[5.5rem] before:right-0 before:top-0 before:h-px before:bg-border before:content-['']" : ""
                  }`}
                >
                  <span className="flex w-14 flex-shrink-0 items-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground/[0.08] text-foreground/80">
                      <UsersIcon className="h-[18px] w-[18px]" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-semibold">{crew ? `Counts for ${crew.name}` : "Count this for a crew"}</span>
                    <span className="mt-0.5 block text-[0.8125rem] text-muted">
                      {crew ? "Your best build adds to its crew score." : "Join a crew and your best build raises its score."}
                    </span>
                  </span>
                  <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
                </Link>
              )}
            </div>
          )}

          <ScoreReasons strengths={currentStrengths} limitingFactors={currentLimitingFactors} />
          <MissingShotsPrompt limitingFactors={currentLimitingFactors} />

          {error && (
            <div className="mt-4">
              <Callout tone="danger">{error}</Callout>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-2.5">
            {cardUrl && (
              <TikTokShareButton vehicleId={vehicleId} text={shareText} cardUrl={cardUrl} bonusClaimed={tiktokBonusClaimed} />
            )}
            <ShareScoreButton vehicleId={vehicleId} text={shareText} cardUrl={cardUrl} refUsername={refUsername} />
          </div>
          <div className="mt-2.5 flex gap-2.5">
            {/* Never narrower than its label: min-w-0 here let a phone
                squeeze "How tiers work" onto two lines in a one-line pill. */}
            <Link
              href="/leaderboard"
              className="glass pressable inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 text-[0.9375rem] font-semibold"
            >
              How tiers work
            </Link>
            {/* Secondary on purpose: sharing is this card's one red
                action, and a re-rate costs Coins. */}
            <Button
              type="button"
              variant="secondary"
              disabled={isGenerating}
              onClick={handleRerate}
              className="h-11 flex-1 text-[0.9375rem] font-semibold"
            >
              {isGenerating ? "Rating…" : "Re-rate"}
            </Button>
          </div>
          <AiDisclosure kind="rating" className="mt-3 text-center" />
        </div>
        {rerateSheet}
      </>
    );
  }

  const labels = subscoreLabels(kind);
  return (
    <>
      {isRevealing && <RatingReveal result={revealResult} onDone={handleRevealDone} decal={revealDecal} kind={kind} landedLabel={held ? "Your score holds" : undefined} />}
      {decalSheet}
      {/* Unrated: the same verdict box as a rated car, waiting to be
          filled — the five categories it will be scored on, with empty
          tracks and no numbers, and the one action that fills them. */}
      <div className="glass-raised elev-2 rounded-[28px] p-5 sm:p-6">
        <p className="micro-label text-muted">SORZA score</p>
        <h2 className="mt-2 text-[2rem] font-bold leading-[1.05] tracking-[-0.035em]">Not rated yet</h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">
          Get a tier, a score out of 100, and exactly what&apos;s holding it back.
        </p>
        <ul className="mt-5 flex flex-col gap-3" aria-label="Scored on">
          {SUBSCORE_ORDER.map((key) => (
            <li key={key} className="grid grid-cols-[7.25rem_1fr] items-center gap-3">
              <span className="truncate text-[0.875rem] text-foreground/70">{labels[key]}</span>
              <span className="h-[5px] rounded-full bg-foreground/[0.08]" aria-hidden />
            </li>
          ))}
        </ul>
        {hasPhotos ? (
          <Button
            type="button"
            disabled={isGenerating}
            onClick={handleRerate}
            className="mt-6 h-12 w-full text-[1rem] font-semibold"
          >
            {isGenerating ? "Rating…" : "Rate my build"}
          </Button>
        ) : (
          <>
            <a
              href="#manage"
              className="pressable mt-6 flex h-12 w-full items-center justify-center rounded-full bg-accent text-[1rem] font-semibold text-accent-foreground"
            >
              Add a photo to get rated
            </a>
            <p className="mt-2 text-center text-[0.8125rem] text-muted">The AI rates your ride from its photos.</p>
          </>
        )}
        <AiDisclosure kind="rating" className="mt-3 text-center" />
        {error && (
          <div className="mt-4 w-full">
            <Callout tone="danger">{error}</Callout>
          </div>
        )}
      </div>
      {rerateSheet}
    </>
  );
}

/** Before a paid re-rate: the price, the owner's points, and (inside
 * the 24 hours after the last rating) the cheaper price for waiting. */
function RerateSheet({
  open,
  onClose,
  rated,
  freeAt,
  balance,
  cost,
  onPay,
}: {
  open: boolean;
  onClose: () => void;
  rated: boolean;
  freeAt: string | null;
  balance: number;
  cost: number;
  onPay: () => void;
}) {
  const wait = freeAt ? formatWait(new Date(freeAt)) : null;
  const canPay = balance >= cost;
  return (
    <Sheet open={open} onClose={onClose} title={rated ? "Re-rate" : "Rate now"}>
      <div className="flex flex-col gap-5">
        <p className="text-[0.9375rem] leading-relaxed text-muted">
          {wait
            ? `Changed something or got better photos? See your new score now, or wait ${wait} and re-rate for ${RERATE_POINTS} Coins.`
            : "Changed something or got better photos? Each re-rate costs SORZA Coins, and your new score replaces the old one."}
        </p>
        <div className="flex items-center justify-between rounded-[16px] bg-foreground/[0.05] px-4 py-3">
          <span className="text-[0.875rem] text-muted">Your Coins</span>
          <span className="numeral text-[0.9375rem] font-semibold">{balance.toLocaleString()}</span>
        </div>
        {canPay ? (
          <Button type="button" onClick={onPay} className="h-12 w-full text-[0.9375rem] font-semibold">
            Re-rate for <span className="numeral mx-1">{cost}</span> Coins
          </Button>
        ) : (
          <>
            <p className="text-center text-[0.8125rem] text-muted">
              You need <span className="numeral">{cost - balance}</span> more Coins.
            </p>
            <Link
              href="/store"
              className="pressable flex h-12 w-full items-center justify-center rounded-full bg-accent text-[0.9375rem] font-semibold text-accent-foreground"
            >
              Get SORZA Coins
            </Link>
          </>
        )}
        <button type="button" onClick={onClose} className="h-10 text-[0.875rem] font-medium text-muted">
          {wait ? `Wait ${wait} for the ${RERATE_POINTS}-Coin re-rate` : "Not now"}
        </button>
      </div>
    </Sheet>
  );
}
