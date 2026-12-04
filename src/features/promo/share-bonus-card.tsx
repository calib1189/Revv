import Link from "next/link";
import { SHARE_BONUS, SHARE_BONUS_PATH, type ShareBonusReminder } from "@/lib/promo/share-bonus";
import { ChevronRightIcon } from "@/components/ui/icons";

/** The way back to the Share SORZA offer from the Store, for someone who
 * closed the pop-up to go post first. Gone once they're paid or it ends. */
export function ShareBonusCard({ reminder }: { reminder: Exclude<ShareBonusReminder, null> }) {
  return (
    <Link href={SHARE_BONUS_PATH} className="pressable glass-raised elev-1 flex items-center gap-4 rounded-[22px] p-4">
      <span className="numeral flex-shrink-0 text-[1.75rem] font-bold leading-none tracking-[-0.03em] text-accent">
        +{SHARE_BONUS.points}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-semibold leading-snug">
          {reminder === "pending" ? "We're checking your post" : "Post about us, get SORZA Coins"}
        </span>
        <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted">
          {reminder === "pending" ? "You'll get a notification when they're added" : "Already posted? Send your screenshot"}
        </span>
      </span>
      <ChevronRightIcon className="h-5 w-5 flex-shrink-0 text-muted" />
    </Link>
  );
}
