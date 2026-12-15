import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getLatestShareProof, type ShareProof } from "@/lib/db/share-proofs";
import { hasAdminGrant } from "@/lib/db/points";
import { isShareBonusLive, SHARE_BONUS, SHARE_BONUS_PATH } from "@/lib/promo/share-bonus";
import { ShareProofForm } from "@/features/promo/share-proof-form";
import { CheckIcon, ClockIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Share SORZA" };

const STEPS = [
  "Post about SORZA on TikTok, Instagram, YouTube, X, Facebook or Snapchat: your car's score, a battle, a video, anything.",
  "Take a screenshot that shows the post and your account name.",
  "Send it below. We check it and add the Coins, usually within a day.",
];

/** Post about SORZA anywhere, send proof, get points once an admin checks
 * it (0146). Shows where this person is: paid, waiting, turned down, or
 * not sent yet. */
export default async function ShareBonusPage() {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${SHARE_BONUS_PATH}`);

  const supabase = await createClient();
  // Before 0146 runs there's no proof to read: treated as none sent.
  const [paid, proof] = await Promise.all([
    hasAdminGrant(supabase, user.id, SHARE_BONUS.id).catch(() => false),
    getLatestShareProof(supabase, user.id).catch((): ShareProof | null => null),
  ]);
  const live = isShareBonusLive(new Date());
  const endDate = new Date(SHARE_BONUS.endsAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <p className="numeral text-[3rem] font-bold leading-none tracking-[-0.04em] text-accent">+{SHARE_BONUS.points}</p>
      <h1 className="mt-2 text-balance text-[2rem] font-bold leading-tight tracking-[-0.03em]">
        SORZA Coins for posting about us
      </h1>
      <p className="mt-2 text-[0.9375rem] text-muted">
        {live ? `Through ${endDate}. Once per person.` : "This offer has ended."}
      </p>

      <div className="mt-7 flex flex-col gap-6">
        {paid ? (
          <Status icon={<CheckIcon className="h-5 w-5" />} tone="success" title={`${SHARE_BONUS.points} Coins added`}>
            Thanks for sharing SORZA. They&apos;re in your Coins balance now.
          </Status>
        ) : proof?.status === "pending" ? (
          <Status icon={<ClockIcon className="h-5 w-5" />} tone="muted" title="We're checking your post">
            You&apos;ll get a notification when the Coins are added, usually within a day.
          </Status>
        ) : (
          <>
            {live && proof?.status === "rejected" && (
              <Status icon={<ClockIcon className="h-5 w-5" />} tone="danger" title="We couldn't confirm that one">
                Make sure the screenshot shows a post about SORZA and your account name, then send it again.
              </Status>
            )}
            {live ? (
              <>
                <ol className="glass-raised elev-1 flex flex-col gap-3 rounded-[22px] p-5">
                  {STEPS.map((step, i) => (
                    <li key={step} className="flex gap-3 text-[0.9375rem] leading-snug">
                      <span className="numeral flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-accent/15 text-[0.8125rem] font-bold text-accent">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <ShareProofForm userId={user.id} />
              </>
            ) : (
              <Link
                href="/store"
                className="pressable flex h-12 items-center justify-center rounded-full bg-foreground/[0.08] text-[0.9375rem] font-semibold"
              >
                Back to the Shop
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Status({
  icon,
  tone,
  title,
  children,
}: {
  icon: React.ReactNode;
  tone: "success" | "muted" | "danger";
  title: string;
  children: React.ReactNode;
}) {
  const color = tone === "success" ? "bg-success/15 text-success" : tone === "danger" ? "bg-danger/15 text-danger" : "bg-foreground/10 text-foreground";
  return (
    <div className="glass-raised elev-1 flex gap-4 rounded-[22px] p-5">
      <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${color}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[1rem] font-semibold">{title}</p>
        <p className="mt-1 text-[0.875rem] leading-snug text-muted">{children}</p>
      </div>
    </div>
  );
}
