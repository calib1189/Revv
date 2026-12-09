/**
 * What a creator partner (0150) has earned, worked out at read time and
 * never stored: their share of what the people they invited spent in the
 * app, plus any credits added by hand, less what's been paid out.
 *
 * A purchase counts when it was made by someone they invited, on or after
 * the day the deal started, within `referralMonths` of that person
 * joining, and it wasn't refunded. The share is taken of what SORZA
 * keeps: Apple's and Google's cut comes off in-app purchases first
 * (afterStoreFee); web purchases count in full. Rounded down to whole
 * cents once on the total.
 */

/** What Apple and Google keep of an in-app purchase: 15% under their
 * small-business programs (it's 30% for anyone outside them). */
export const STORE_FEE_BPS: Record<string, number> = { apple: 1500, google: 1500 };

/** A purchase's price after the app store's cut, rounded down to whole
 * cents. Web (Stripe) purchases have no store cut. */
export function afterStoreFee(amountCents: number, store: string | undefined): number {
  const fee = store ? (STORE_FEE_BPS[store] ?? 0) : 0;
  return Math.floor((amountCents * (10000 - fee)) / 10000);
}

export interface CreatorDeal {
  referralShareBps: number;
  referralMonths: number;
  startedAt: string;
}

export interface ReferredPerson {
  inviteeId: string;
  joinedAt: string;
}

export interface ReferredPurchase {
  buyerId: string;
  amountCents: number;
  createdAt: string;
  refunded?: boolean;
  /** Where it was paid: "apple" and "google" take a store cut first. */
  store?: string;
}

export interface LedgerAmount {
  kind: "credit" | "payout";
  amountCents: number;
}

export interface CreatorEarnings {
  referredCount: number;
  /** Referred people who've spent anything that counts. */
  payingCount: number;
  /** What referred people spent that counts toward the share, after
   * the app stores' cut. */
  revenueCents: number;
  referralEarnedCents: number;
  creditsCents: number;
  paidCents: number;
  /** Earned + credits - paid: what's still owed. */
  balanceCents: number;
  /** Counted spend per referred person. */
  perPerson: Map<string, number>;
}

/** `iso` plus `months` calendar months, landing on the last day of the
 * month when the day doesn't exist (Jan 31 + 1 month = Feb 28). */
export function addMonths(iso: string, months: number): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}

export function computeCreatorEarnings({
  deal,
  referrals,
  purchases,
  ledger,
}: {
  deal: CreatorDeal;
  referrals: ReferredPerson[];
  purchases: ReferredPurchase[];
  ledger: LedgerAmount[];
}): CreatorEarnings {
  const dealStart = new Date(deal.startedAt).getTime();
  const windows = new Map<string, { from: number; until: number }>();
  for (const r of referrals) {
    const joined = new Date(r.joinedAt).getTime();
    windows.set(r.inviteeId, {
      from: Math.max(joined, dealStart),
      until: new Date(addMonths(r.joinedAt, deal.referralMonths)).getTime(),
    });
  }

  const perPerson = new Map<string, number>(referrals.map((r) => [r.inviteeId, 0]));
  let revenueCents = 0;
  for (const p of purchases) {
    const window = windows.get(p.buyerId);
    if (!window || p.refunded || p.amountCents <= 0) continue;
    const at = new Date(p.createdAt).getTime();
    if (at < window.from || at >= window.until) continue;
    const net = afterStoreFee(p.amountCents, p.store);
    revenueCents += net;
    perPerson.set(p.buyerId, (perPerson.get(p.buyerId) ?? 0) + net);
  }

  const referralEarnedCents = Math.floor((revenueCents * deal.referralShareBps) / 10000);
  const creditsCents = ledger.filter((l) => l.kind === "credit").reduce((sum, l) => sum + l.amountCents, 0);
  const paidCents = ledger.filter((l) => l.kind === "payout").reduce((sum, l) => sum + l.amountCents, 0);

  return {
    referredCount: referrals.length,
    payingCount: [...perPerson.values()].filter((cents) => cents > 0).length,
    revenueCents,
    referralEarnedCents,
    creditsCents,
    paidCents,
    balanceCents: referralEarnedCents + creditsCents - paidCents,
    perPerson,
  };
}

/** 1500 → "15%", 1250 → "12.5%". */
export function formatShare(bps: number): string {
  const pct = bps / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}
