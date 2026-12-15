import { REFERRAL_POINTS } from "@/lib/invites/rewards";
import Link from "next/link";
import { Avatar } from "@/features/feed/avatar";
import { ThemeToggle } from "@/features/settings/theme-toggle";
import { PlaybackSettings } from "@/features/settings/playback-settings";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { AccountSettingsList } from "@/features/auth/account-switcher";
import type { OtherAccounts } from "@/features/auth/other-accounts";
import { DeleteAccountButton } from "@/features/auth/delete-account-button";
import { ReplayTutorialRow } from "@/features/tutorial/replay-tutorial-row";
import { ShareProfileRow } from "@/features/profile/share-profile-row";
import { GroupedList, GroupedRow, RowIcon } from "@/components/ui/grouped-list";
import type { ReactNode } from "react";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import {
  BookmarkIcon,
  HeartIcon,
  EyeIcon,
  BellIcon,
  BlockIcon,
  GemIcon,
  ShoppingBagIcon,
  InfoIcon,
  LockIcon,
  ChevronRightIcon,
  FlagIcon,
  GlobeIcon,
  PersonIcon,
  PersonPlusIcon,
} from "@/components/ui/icons";

/** The small grey caption iOS Settings puts over a group. The app's
 * large SectionTitle suits browsing pages; on a screen of eight groups it
 * gave Settings eight headlines competing with its own. */
function GroupHeader({ children }: { children: ReactNode }) {
  return <h2 className="mb-1.5 px-4 text-[0.8125rem] font-medium uppercase tracking-[0.04em] text-muted">{children}</h2>;
}

/** Settings' first screen, from data the page has already read. Split
 * from the page so its look can be checked without a signed-in session. */
export function SettingsHome({
  profile,
  email,
  avatarUrl,
  pendingForAdmin,
  otherAccounts,
}: {
  profile: { username: string; displayName: string | null; isAdmin: boolean } | null;
  email: string | null;
  avatarUrl: string | null;
  pendingForAdmin: number;
  otherAccounts: OtherAccounts;
}) {
  return (
    <PageShell>
      <PageHeader title="Settings" />

      <div className="flex flex-col gap-7">
        {/* The account card at the top, the way Settings opens with
            your Apple Account. */}
        {profile && (
          <Link
            href="/settings/profile"
            className="pressable glass-raised elev-1 flex items-center gap-4 rounded-[22px] p-4"
          >
            <Avatar
              username={profile.username}
              avatarUrl={avatarUrl}
              className="h-16 w-16 text-2xl"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[1.25rem] font-semibold tracking-[-0.01em]">
                {profile.displayName || `@${profile.username}`}
              </p>
              <p className="mt-0.5 truncate text-[0.8125rem] text-muted">
                @{profile.username} · Name, photo, bio
              </p>
            </div>
            <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
          </Link>
        )}

        <GroupedList>
          <GroupedRow
            href="/invite"
            label="Invite friends"
            detail={`${REFERRAL_POINTS} Coins for each friend who adds a car`}
            icon={<RowIcon color="#30d158"><PersonPlusIcon /></RowIcon>}
          />
          {profile && <ShareProfileRow username={profile.username} />}
        </GroupedList>

        {/* First for whoever runs the place, with what's waiting. */}
        {profile?.isAdmin && (
          <GroupedList>
            <GroupedRow
              href="/admin"
              label="Admin"
              detail={pendingForAdmin > 0 ? `${pendingForAdmin} waiting on you` : "Everything's reviewed"}
              icon={<RowIcon color="var(--accent)"><LockIcon /></RowIcon>}
              value={
                pendingForAdmin > 0 ? (
                  <span className="numeral rounded-full bg-danger px-2 py-0.5 text-[0.75rem] font-semibold text-white">
                    {pendingForAdmin}
                  </span>
                ) : undefined
              }
            />
          </GroupedList>
        )}

        <section>
          <GroupHeader>Account</GroupHeader>
          <GroupedList>
            <GroupedRow
              href="/settings/account"
              label="Email & password"
              detail={email ?? undefined}
              icon={<RowIcon color="#0a84ff"><PersonIcon /></RowIcon>}
            />
            <GroupedRow
              href="/settings/notifications"
              label="Notifications"
              detail="Alerts and which kinds you get"
              icon={<RowIcon color="#ff453a"><BellIcon /></RowIcon>}
            />
            <GroupedRow
              href="/settings/blocked"
              label="Blocked accounts"
              icon={<RowIcon color="#8e8e93"><BlockIcon /></RowIcon>}
            />
          </GroupedList>
        </section>

        <section>
          <GroupHeader>Playback</GroupHeader>
          <PlaybackSettings />
        </section>

        <section>
          <GroupHeader>Appearance</GroupHeader>
          <ThemeToggle />
        </section>

        <section>
          <GroupHeader>Your content</GroupHeader>
          <GroupedList>
            <GroupedRow
              href="/saved"
              label="Saved"
              icon={<RowIcon color="#ff9f0a"><BookmarkIcon /></RowIcon>}
            />
            <GroupedRow
              href="/notifications"
              label="Activity"
              icon={<RowIcon color="#ff375f"><HeartIcon /></RowIcon>}
            />
            <GroupedRow
              href="/studio"
              label="Creator Studio"
              detail="Views and engagement on every post"
              icon={<RowIcon color="#5e5ce6"><EyeIcon /></RowIcon>}
            />
          </GroupedList>
        </section>

        <section>
          <GroupHeader>Business</GroupHeader>
          <GroupedList footer="Claim your shop to add photos to its Discover listing.">
            <GroupedRow
              href="/advertise"
              label="Advertise on SORZA"
              icon={<RowIcon color="#30b0c7"><GemIcon /></RowIcon>}
            />
            <GroupedRow
              href="/settings/business"
              label="Business profile"
              icon={<RowIcon color="#34c759"><ShoppingBagIcon /></RowIcon>}
            />
          </GroupedList>
        </section>

        <section>
          <GroupHeader>Help & about</GroupHeader>
          <GroupedList>
            <ReplayTutorialRow />
            <GroupedRow
              href="/legal/support"
              label="Support"
              detail="Questions, problems, feedback"
              icon={<RowIcon color="#8e8e93"><InfoIcon /></RowIcon>}
            />
            <GroupedRow
              href="/legal/guidelines"
              label="Community guidelines"
              icon={<RowIcon color="#ff9f0a"><FlagIcon /></RowIcon>}
            />
            <GroupedRow
              href="/legal/terms"
              label="Terms of service"
              icon={<RowIcon color="#8e8e93"><GlobeIcon /></RowIcon>}
            />
            <GroupedRow
              href="/legal/privacy"
              label="Privacy policy"
              icon={<RowIcon color="#8e8e93"><LockIcon /></RowIcon>}
            />
          </GroupedList>
          <p className="mt-2 px-4 text-[0.6875rem] text-muted/70">
            As an Amazon Associate, SORZA earns from qualifying purchases.
          </p>
        </section>

        <section>
          <GroupHeader>Accounts</GroupHeader>
          <AccountSettingsList others={otherAccounts.accounts} canAdd={otherAccounts.canAdd} />
        </section>

        <div className="flex flex-col gap-4">
          <SignOutButton
            username={profile?.username ?? null}
            hasOtherAccounts={otherAccounts.accounts.length > 0}
          />
          {profile && <DeleteAccountButton username={profile.username} />}
        </div>
      </div>
    </PageShell>
  );
}
