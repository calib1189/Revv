import Link from "next/link";
import { MediaImg } from "@/components/ui/media-img";
import { ChevronRightIcon } from "@/components/ui/icons";
import { addDays, dailyDateKey } from "@/lib/daily/day";
import type { BattleView } from "@/lib/battles/load";

function dayLabel(dateKey: string, todayKey: string): string {
  if (dateKey === addDays(todayKey, -1)) return "Yesterday";
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

/** Battles grouped by day, keeping the newest-first order they came in. */
function byDay(battles: BattleView[]): { dateKey: string; battles: BattleView[] }[] {
  const days: { dateKey: string; battles: BattleView[] }[] = [];
  for (const b of battles) {
    const day = days.at(-1);
    if (day?.dateKey === b.dateKey) day.battles.push(b);
    else days.push({ dateKey: b.dateKey, battles: [b] });
  }
  return days;
}

/** Every recent battle's result, newest day first: both cars, who won and
 * by how much. Each opens that battle's result to watch again. */
export function PastBattles({
  battles,
  title = "Past results",
  seeAll = false,
}: {
  battles: BattleView[];
  /** Null leaves the heading off (a page that already has one). */
  title?: string | null;
  /** Link on to the full results page. */
  seeAll?: boolean;
}) {
  if (battles.length === 0) return null;
  const todayKey = dailyDateKey(new Date());
  return (
    <section id="past-results" className="flex scroll-mt-20 flex-col gap-5">
      {title !== null && (
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-[1.125rem] font-bold">{title}</h2>
          {seeAll && (
            <Link href="/battle/results" className="text-[0.875rem] font-semibold text-accent">
              See all
            </Link>
          )}
        </div>
      )}
      {byDay(battles).map((day) => (
        <div key={day.dateKey} className="flex flex-col gap-2">
          <h3 className="micro-label px-1 text-muted">{dayLabel(day.dateKey, todayKey)}</h3>
          <ul className="glass-raised elev-1 flex flex-col overflow-hidden rounded-[22px]">
            {day.battles.map((b, i) => (
              <PastBattleRow key={b.id} battle={b} divided={i > 0} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function PastBattleRow({ battle: b, divided }: { battle: BattleView; divided: boolean }) {
  const r = b.result!;
  const total = r.a + r.b;
  const pctA = Math.round((r.a / total) * 100);
  const winner = r.winnerId === b.a.vehicleId ? b.a : r.winnerId === b.b.vehicleId ? b.b : null;
  const loser = winner === b.a ? b.b : winner === b.b ? b.a : null;
  const winPct = winner === b.a ? pctA : 100 - pctA;
  const yours = b.isOwner
    ? winner && winner.vehicleId === b.myCarId
      ? "Your car won"
      : winner
        ? "Your car lost"
        : null
    : b.myVote
      ? b.myVote === r.winnerId
        ? "You called it"
        : winner
          ? "Your pick lost"
          : null
      : null;
  return (
    <li className="relative">
      {divided && <span className="absolute left-4 right-4 top-0 h-px bg-border" />}
      <Link href={`/battle/${b.id}`} className="pressable flex items-center gap-3 px-4 py-3">
        <span className="relative flex h-14 w-[5.25rem] flex-shrink-0 overflow-hidden rounded-[12px] bg-surface-raised">
          {[b.a, b.b].map((car) => (
            <span
              key={car.vehicleId}
              className={`relative h-full w-1/2 ${winner && winner.vehicleId !== car.vehicleId ? "opacity-40 grayscale" : ""}`}
            >
              <MediaImg src={car.heroUrl} sizes="44px" className="h-full w-full object-cover" loading="lazy" />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold">
            {winner && loser ? `${winner.title} beat ${loser.title}` : `${b.a.title} tied ${b.b.title}`}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.8125rem] text-muted">
            <span className="numeral">
              {winner ? `${winPct}–${100 - winPct}` : "50–50"} · {total} {total === 1 ? "vote" : "votes"}
            </span>
            {r.upset && (
              <span className="rounded-full bg-accent/15 px-1.5 text-[0.625rem] font-bold uppercase tracking-[0.06em] text-accent">
                Upset
              </span>
            )}
            {yours && <span className="font-medium text-foreground/80">{yours}</span>}
          </span>
        </span>
        <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted" />
      </Link>
    </li>
  );
}
