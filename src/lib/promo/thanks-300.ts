/*
 * "Thanks for 300" (2026-12-09): every account SORZA had when it hit 300
 * users got 300 Coins, an inbox notification and a push. Sent once, by
 * hand, from /api/admin/thanks-300.
 */
export const THANKS_300 = {
  /** The ledger source id: one grant per person, ever. */
  id: "thanks_300_users",
  points: 300,
  /** Notification kind; reads after "SORZA" (lib/notifications/verbs.ts). */
  kind: "coins_thanks",
  /** daily_push_log key: a fixed past day keeps it one push per person. */
  pushLogDay: "2000-01-03",
  push: {
    title: "We hit 300. Thank you 🙏",
    body: "SORZA just passed 300 members and you're one of them. Here's 300 free Coins on us. Spend them on an instant re-rate.",
    url: "/store",
  },
} as const;
