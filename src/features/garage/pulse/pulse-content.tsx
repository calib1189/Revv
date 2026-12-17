"use client";

import Image from "next/image";
import { isScoreChangeWorthShowing } from "@/lib/rating/score-slip";
import Link from "next/link";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { MediaImg } from "@/components/ui/media-img";
import {
  BoltIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  FlameIcon,
  GarageIcon,
  GiftIcon,
  StarIcon,
  TrophyIcon,
  UsersIcon,
  WrenchIcon,
} from "@/components/ui/icons";
import { RANK_LABELS, RANK_TEXT_COLORS, rankForScore, tierProgress } from "@/lib/rating/rank";
import { greetingFor, type PulseIcon, type PulseRow } from "@/lib/garage/pulse";
import type { PulseData } from "@/lib/garage/load-pulse";
import type { CheckIn } from "@/features/garage/pulse/check-in-actions";
import { ChestOpener } from "@/features/daily/chest-opener";
import { SHARE_BONUS, SHARE_BONUS_PATH } from "@/lib/promo/share-bonus";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/** One quiet, single-color icon per row: the color comes from the text,
 * not from the row. */
const ROW_ICONS: Record<PulseIcon, IconComponent> = {
  trophy: TrophyIcon,
  star: StarIcon,
  users: UsersIcon,
  calendar: CalendarIcon,
  wrench: WrenchIcon,
  gift: GiftIcon,
  bolt: BoltIcon,
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The score counting up to its value, once, when the sheet opens. With
 * reduced motion it just shows the number. (The sheet only renders on the
 * client, after it's opened, so reading the preference up front is safe.) */
function useCountUp(target: number | null, ms = 1300, delay = 250): number | null {
  const [value, setValue] = useState<number | null>(() =>
    target === null ? null : prefersReducedMotion() ? target : 0,
  );
  useEffect(() => {
    if (target === null || prefersReducedMotion()) return;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setValue(target * (1 - Math.pow(1 - t, 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, delay]);
  return value;
}

function SectionTitle({ children }: { children: string }) {
  return <h3 className="mb-3.5 mt-10 text-[1.375rem] font-bold leading-tight tracking-[-0.02em]">{children}</h3>;
}

const RING_R = 52;
const RING_C = 2 * Math.PI * RING_R;

const lastScoreKey = (userId: string) => `sorza-pulse-score:${userId}`;

/** The score this phone last showed in the Pulse, when it was for the
 * same car and differs from now: the ring then moves from that to the new
 * one. Kept in the browser, as a per-device convenience. Read once, when
 * the sheet opens (it only renders on the client), then replaced. */
function usePreviousScore(userId: string, vehicleId: string, score: number | null): number | null {
  const [previous] = useState<number | null>(() => {
    if (score === null) return null;
    try {
      const saved = JSON.parse(localStorage.getItem(lastScoreKey(userId)) ?? "null") as { v?: string; s?: number } | null;
      if (saved?.v !== vehicleId || typeof saved.s !== "number") return null;
      return Math.abs(saved.s - score) >= 0.005 ? saved.s : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (score === null) return;
    try {
      localStorage.setItem(lastScoreKey(userId), JSON.stringify({ v: vehicleId, s: score }));
    } catch {
      // No storage: the ring just counts up, as on a first open.
    }
  }, [userId, vehicleId, score]);
  return previous;
}

/** From the old score to the new one, eased, after the sheet has risen.
 * With reduced motion it's the new score straight away. */
function useScoreChange(from: number | null, to: number | null, ms = 1700, delay = 650): number | null {
  const [value, setValue] = useState<number | null>(() => (from === null || to === null || prefersReducedMotion() ? to : from));
  useEffect(() => {
    if (from === null || to === null || prefersReducedMotion()) return;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setValue(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, ms, delay]);
  return value;
}

/** The score inside a ring that fills to the score out of 100 (full is a
 * perfect 100): the one signature piece of the sheet. On a first look it counts
 * up; when the score changed since you last looked, `changing` is the
 * score on its way from the old number to the new, and the ring and its
 * colour follow it (through a tier change, if there is one). */
function ScoreRing({ hero, changing }: { hero: PulseData["hero"]; changing: number | null }) {
  const counted = useCountUp(changing === null ? hero.score : null);
  const shown = changing ?? counted;
  const tier = changing !== null ? rankForScore(changing) : hero.tier;
  const color = tier ? RANK_TEXT_COLORS[tier] : undefined;
  const [armed, setArmed] = useState(prefersReducedMotion);
  useEffect(() => {
    if (armed) return;
    const id = setTimeout(() => setArmed(true), 250);
    return () => clearTimeout(id);
  }, [armed]);
  // Out of 100, so a full ring means a perfect score and the ring always
  // agrees with the number inside it (an 85 is 85% of the way round).
  const target = changing ?? hero.score;
  const progress = target !== null && (changing !== null || armed) ? Math.min(1, Math.max(0, target / 100)) : 0;
  return (
    <span className="relative block h-[132px] w-[132px] flex-shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={RING_R} fill="none" strokeWidth="7" className="stroke-foreground/[0.09]" />
        {hero.score !== null && (
          <circle
            cx="60"
            cy="60"
            r={RING_R}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            stroke={color}
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C * (1 - progress)}
            style={changing !== null ? undefined : { transition: "stroke-dashoffset 1400ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        {shown !== null ? (
          <>
            <span className="numeral text-[1.875rem] font-bold leading-none tracking-[-0.04em]" style={{ color }}>
              {shown.toFixed(2)}
            </span>
            <span className="mt-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">Score</span>
          </>
        ) : (
          <span className="text-[0.9375rem] font-semibold text-muted">No score</span>
        )}
      </span>
    </span>
  );
}

/** The photo runs edge to edge under the top of the sheet and fades into
 * the page, with the greeting set over its lower edge. */
function Cover({ hero, greeting, date }: { hero: PulseData["hero"]; greeting: string; date: string }) {
  return (
    <div className="relative aspect-[5/6] w-full overflow-hidden bg-foreground/[0.06]">
      <div className="pulse-photo-in h-full w-full">
        <MediaImg src={hero.heroUrl} sizes="(max-width: 512px) 100vw, 512px" className="h-full w-full object-cover" loading="eager" />
      </div>
      <span className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-background via-background/75 to-transparent" />
      <div className="absolute inset-x-6 bottom-2">
        <p className="text-[0.9375rem] font-medium text-muted">{date}</p>
        <h2 className="animate-section-rise mt-1 text-[2.375rem] font-bold leading-[1.05] tracking-[-0.04em] text-foreground" style={{ animationDelay: "140ms" }}>
          {greeting}
        </h2>
      </div>
    </div>
  );
}

function Standing({ hero, userId, onNavigate }: { hero: PulseData["hero"]; userId: string; onNavigate: () => void }) {
  const lastSeen = usePreviousScore(userId, hero.vehicleId, hero.score);
  // The community bonus fades a little every day, so most looks find the
  // score a few hundredths lower. That isn't news: a drop only shows (and
  // the ring only counts down) once it's a real one. Rises always show.
  const previous = isScoreChangeWorthShowing(lastSeen, hero.score) ? lastSeen : null;
  const changing = useScoreChange(previous, previous === null ? null : hero.score);
  // While the score moves, the badge, tier name and distance to the next
  // tier move with it; after, they're the real ones from the page.
  const live = changing !== null ? tierProgress(changing) : null;
  const tier = live ? live.tier : hero.tier;
  const nextTier = live ? live.next : hero.nextTier;
  const pointsToNext = live ? live.pointsToNext : hero.pointsToNext;
  const color = tier ? RANK_TEXT_COLORS[tier] : undefined;
  const moved = hero.movement && hero.movement.kind !== "new" ? hero.movement : null;
  const delta = previous !== null && hero.score !== null ? Math.round((hero.score - previous) * 100) / 100 : null;
  return (
    <Link
      href={`/garage/${hero.vehicleId}`}
      // Closes the sheet like every other row: it lives on the Garage
      // panel, which stays mounted, so it used to stay up over the car.
      onClick={onNavigate}
      className="pressable animate-section-rise flex items-center gap-5"
      style={{ animationDelay: "260ms" }}
    >
      <ScoreRing hero={hero} changing={changing} />
      <span className="min-w-0 flex-1">
        {tier ? (
          <span className="flex items-center gap-1.5">
            <span key={tier} className="animate-fade-in relative block h-6 w-6 flex-shrink-0">
              <Image src={`/ranks/${tier}.webp`} alt="" fill sizes="24px" className="object-contain" />
            </span>
            <span className="text-[0.9375rem] font-bold tracking-[0.01em]" style={{ color }}>
              {RANK_LABELS[tier]}
            </span>
          </span>
        ) : (
          <span className="text-[0.9375rem] font-semibold text-muted">Not rated yet</span>
        )}
        <span className="mt-1.5 block truncate text-[1.375rem] font-semibold leading-tight tracking-[-0.02em]">{hero.name}</span>
        <span className="mt-1 block text-[0.9375rem] text-muted">
          {hero.score === null ? (
            <span className="font-semibold text-accent">Get a score</span>
          ) : nextTier && pointsToNext != null ? (
            <>
              <span className="numeral">{pointsToNext.toFixed(2)}</span> to {RANK_LABELS[nextTier]}
            </>
          ) : (
            "The top tier"
          )}
          {moved && (
            <>
              {" "}
              · {moved.kind === "up" ? "Up" : "Down"} {moved.places} today
            </>
          )}
        </span>
        {delta !== null && delta !== 0 && (
          <span className={`numeral mt-1 block text-[0.875rem] font-semibold ${delta > 0 ? "text-success" : "text-muted"}`}>
            {delta > 0 ? "+" : "−"}
            {Math.abs(delta).toFixed(2)} since you last looked
          </span>
        )}
      </span>
    </Link>
  );
}

/** A group of rows on one soft surface, hairlines between them. */
function RowGroup({ rows, onNavigate, delay = 0 }: { rows: PulseRow[]; onNavigate: () => void; delay?: number }) {
  return (
    <ul
      className="animate-section-rise overflow-hidden rounded-[20px] bg-foreground/[0.05] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06)]"
      style={{ animationDelay: `${delay}ms` }}
    >
      {rows.map((row, i) => {
        const Icon = ROW_ICONS[row.icon];
        return (
          <li key={row.key} className="relative">
            {i > 0 && <span className="absolute left-[3.5rem] right-0 top-0 h-px bg-foreground/[0.08]" />}
            <Link href={row.href} onClick={onNavigate} className="pressable flex items-center gap-3.5 py-3.5 pl-4 pr-3.5">
              <Icon className="h-[22px] w-[22px] flex-shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className={`block text-[1.0625rem] leading-snug ${row.isNew ? "font-semibold" : "font-medium"}`}>
                  {row.title}
                </span>
                <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted">{row.detail}</span>
              </span>
              {row.isNew && <span aria-label="New" className="h-[7px] w-[7px] flex-shrink-0 rounded-full bg-accent" />}
              <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/70" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function QuietDay() {
  return (
    <p className="animate-section-rise text-[1.0625rem] leading-relaxed text-muted" style={{ animationDelay: "340ms" }}>
      Nothing new since yesterday. Post your car to get people rating it.
    </p>
  );
}

/** Today's garage, the first thing under your score: every day you open
 * the app, your streak goes up and there's a garage to open. While the
 * check-in is still answering, a quiet placeholder holds its place. */
function GarageSection({
  checkIn,
  onOpened,
}: {
  checkIn: CheckIn | null;
  onOpened: () => void;
}) {
  const streak = checkIn?.streak ?? null;
  const kept = streak ? streak.activeToday && streak.current > 0 : false;
  return (
    <>
      <SectionTitle>Today&apos;s garage</SectionTitle>
      <div className="animate-section-rise flex flex-col gap-3" style={{ animationDelay: "300ms" }}>
        {checkIn === null ? (
          <div aria-label="Getting today's garage" className="h-[232px] animate-pulse rounded-[24px] bg-foreground/[0.05]" />
        ) : checkIn.chest ? (
          <ChestOpener
            variant="hero"
            chestDate={checkIn.chest.chestDate}
            username={checkIn.chest.username}
            avatarUrl={checkIn.chest.avatarUrl}
            streakDay={kept ? streak!.current : null}
            onOpened={onOpened}
          />
        ) : (
          <div className="flex items-center gap-3.5 rounded-[20px] bg-foreground/[0.05] py-3.5 pl-4 pr-3.5 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06)]">
            <GarageIcon className="h-[22px] w-[22px] flex-shrink-0 text-muted" />
            <span className="min-w-0 flex-1">
              <span className="block text-[1.0625rem] font-semibold leading-snug">
                {kept ? "Today's garage is open" : "No garage yet today"}
              </span>
              <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted">
                {kept ? "Another one tomorrow" : "Come back in a bit"}
              </span>
            </span>
          </div>
        )}
        {streak && (
          <div className="flex items-center gap-3.5 rounded-[20px] bg-foreground/[0.05] py-3.5 pl-4 pr-3.5 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06)]">
            {kept ? (
              <FlameIcon className="flame-flicker h-[22px] w-[22px] flex-shrink-0 text-accent" />
            ) : (
              <FlameIcon className="h-[22px] w-[22px] flex-shrink-0 text-muted" />
            )}
            <span className="min-w-0 flex-1">
              <span className="numeral block text-[1.0625rem] font-semibold leading-snug">
                {streak.current > 0 ? `${streak.current} day streak` : "Start a streak"}
              </span>
              <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted">
                {kept ? "Kept for today. Open SORZA tomorrow to keep it going" : "Open SORZA every day to build one"}
              </span>
            </span>
            {kept && <CheckIcon className="h-[20px] w-[20px] flex-shrink-0 text-accent" strokeWidth={2.6} />}
          </div>
        )}
      </div>
    </>
  );
}

function TodaySection({ today, onNavigate }: { today: PulseData["today"]; onNavigate: () => void }) {
  const { battle, daily, shareBonus } = today;
  const rows: PulseRow[] = [];
  if (daily) {
    rows.push({
      key: "daily",
      icon: "star",
      title: daily.title,
      detail: daily.done ? "Sorza Daily · You're in" : "Sorza Daily · Enter your ride",
      href: "/daily",
      isNew: false,
    });
  }
  if (battle) {
    rows.push({ key: "battle", icon: "bolt", title: battle.title, detail: `Build Battle · ${battle.line}`, href: `/battle/${battle.id}`, isNew: battle.needsVote });
  }
  if (shareBonus) {
    rows.push({
      key: "share-bonus",
      icon: "gift",
      title: shareBonus === "pending" ? "We're checking your post" : `Share SORZA, get ${SHARE_BONUS.points} Coins`,
      detail: shareBonus === "pending" ? "Share SORZA · Coins soon" : "Post SORZA on your socials, send a screenshot",
      href: SHARE_BONUS_PATH,
      isNew: shareBonus === "open",
    });
  }
  if (rows.length === 0) return null;

  return (
    <>
      <SectionTitle>Today</SectionTitle>
      <RowGroup rows={rows} onNavigate={onNavigate} delay={470} />
    </>
  );
}

/** What's inside the Garage Pulse sheet: your top car's photo with a
 * greeting over it, your score in its ring, today's garage and streak,
 * what changed since yesterday, and what's open today. Every number comes from
 * loadGaragePulse (real data); a quiet day says so. */
export function PulseContent({
  data,
  checkIn,
  onChestOpened,
  onClose,
}: {
  data: PulseData;
  /** Today's check-in (streak and garage); null while it's loading. */
  checkIn: CheckIn | null;
  onChestOpened: () => void;
  onClose: () => void;
}) {
  // Rendered only on the client, after the sheet opens, so the device's
  // own clock is safe to read here.
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(now);

  return (
    <div>
      <Cover hero={data.hero} greeting={`${greetingFor(now.getHours())}, ${data.firstName}`} date={date} />
      <div className="px-6 pb-12 pt-5">
        <Standing hero={data.hero} userId={data.userId} onNavigate={onClose} />
        <GarageSection checkIn={checkIn} onOpened={onChestOpened} />
        <SectionTitle>Since yesterday</SectionTitle>
        {data.rows.length > 0 ? <RowGroup rows={data.rows} onNavigate={onClose} delay={340} /> : <QuietDay />}
        <TodaySection today={data.today} onNavigate={onClose} />
      </div>
    </div>
  );
}
