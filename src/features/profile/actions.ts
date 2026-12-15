"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireConfirmedUser as requireUser } from "@/lib/auth/require-confirmed-user";
import { followUser, unfollowUser } from "@/lib/db/follows";
import {
  updateProfileBio,
  updateProfileDisplayName,
  updateProfileUsername,
  updateProfileLinks,
  getProfileByUserId,
  getProfileByUsername,
  type ProfileLinks,
} from "@/lib/db/profiles";
import { normalizeHandle, normalizeWebsite, SOCIAL_PLATFORMS } from "@/lib/validation/profile-links";
import { blockUser, unblockUser } from "@/lib/db/blocks";
import { validateBio, validateDisplayName } from "@/lib/validation/profile";
import { isPlaceholderUsername, validateUsername } from "@/lib/validation/username";
import { sendPushToUser } from "@/lib/push/send";

export async function toggleFollowAction(
  followeeId: string,
  followeeUsername: string,
  isFollowing: boolean,
): Promise<void> {
  const { supabase, user } = await requireUser();
  if (user.id === followeeId) throw new Error("You can't follow yourself.");
  if (isFollowing) {
    await unfollowUser(supabase, user.id, followeeId);
  } else {
    const added = await followUser(supabase, user.id, followeeId);
    if (added) after(async () => {
      const actor = await getProfileByUserId(supabase, user.id);
      await sendPushToUser(followeeId, {
        title: "SORZA",
        body: `@${actor?.username ?? "Someone"} started following you`,
        url: `/u/${actor?.username ?? ""}`,
      }, "follows");
    });
  }
  // No revalidatePath: every caller updates optimistically, and a
  // revalidation re-rendered whichever page the tap came from (the feed's
  // follow badge swapped an unscrolled feed for a re-ranked one). The
  // profile page's button refreshes that page itself for the new count.
  void followeeUsername;
}

export async function toggleBlockAction(
  targetUserId: string,
  targetUsername: string,
  isBlocking: boolean,
): Promise<void> {
  const { supabase, user } = await requireUser();
  if (isBlocking) {
    await unblockUser(supabase, user.id, targetUserId);
  } else {
    await blockUser(supabase, user.id, targetUserId);
  }
  revalidatePath(`/u/${targetUsername}`);
  revalidatePath("/settings/blocked");
}

export interface UpdateBioState {
  error: string | null;
  /** Set once the bio is saved, so the form can say so. */
  saved?: boolean;
}

export async function updateBioAction(
  _prevState: UpdateBioState,
  formData: FormData,
): Promise<UpdateBioState> {
  const bio = String(formData.get("bio") ?? "");
  const error = validateBio(bio);
  if (error) return { error };

  const { supabase, user } = await requireUser();
  try {
    const profile = await updateProfileBio(supabase, user.id, bio.trim() || null);
    revalidatePath(`/u/${profile.username}`);
    revalidatePath("/settings/profile");
  } catch (err) {
    console.error("updateBioAction failed:", err);
    return { error: "Couldn't save your bio. Try again." };
  }
  return { error: null, saved: true };
}

export interface UpdateLinksState {
  error: string | null;
  /** Which field the error is about, so the form can point at it. */
  field: string | null;
  saved: boolean;
}

/** Saves the social links and website shown on your profile. Each one is
 * optional; a pasted profile link or "@name" is reduced to the handle. */
export async function updateLinksAction(
  _prevState: UpdateLinksState,
  formData: FormData,
): Promise<UpdateLinksState> {
  const links: ProfileLinks = {
    instagram_handle: null,
    tiktok_handle: null,
    youtube_handle: null,
    snapchat_handle: null,
    website_url: null,
  };
  for (const platform of SOCIAL_PLATFORMS) {
    const result = normalizeHandle(platform, String(formData.get(platform) ?? ""));
    if (result.error) return { error: result.error, field: platform, saved: false };
    links[`${platform}_handle`] = result.value ?? null;
  }
  const website = normalizeWebsite(String(formData.get("website") ?? ""));
  if (website.error) return { error: website.error, field: "website", saved: false };
  links.website_url = website.value ?? null;

  const { supabase, user } = await requireUser();
  try {
    const profile = await updateProfileLinks(supabase, user.id, links);
    revalidatePath(`/u/${profile.username}`);
    revalidatePath("/settings/profile");
  } catch (err) {
    console.error("updateLinksAction failed:", err);
    return { error: "Couldn't save your links. Try again.", field: null, saved: false };
  }
  return { error: null, field: null, saved: true };
}

export interface ClaimUsernameState {
  error: string | null;
  /** Set once the name is saved. */
  claimed: string | null;
}

/** Google and Apple never ask for a username, so those accounts start
 * as "user_<8 hex chars>" (the auth.users trigger's fallback) and must
 * pick a real one before using the app — see ChooseUsernameScreen. Only
 * works while the account still has that placeholder; changing a chosen
 * name goes through changeUsernameAction in Settings. */
export async function claimUsernameAction(
  _prevState: ClaimUsernameState,
  formData: FormData,
): Promise<ClaimUsernameState> {
  const username = String(formData.get("username") ?? "").trim();
  const error = validateUsername(username);
  if (error) return { error, claimed: null };
  if (isPlaceholderUsername(username)) return { error: "Pick a name of your own.", claimed: null };

  const { supabase, user } = await requireUser();
  const current = await getProfileByUserId(supabase, user.id);
  if (current && !isPlaceholderUsername(current.username)) {
    return { error: null, claimed: current.username };
  }
  const existing = await getProfileByUsername(supabase, username);
  if (existing && existing.id !== user.id) return { error: "That username is taken.", claimed: null };

  try {
    await updateProfileUsername(supabase, user.id, username);
  } catch (err) {
    const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? "");
    if (message.toLowerCase().includes("duplicate")) return { error: "That username is taken.", claimed: null };
    return { error: "Couldn't save that username. Try again.", claimed: null };
  }
  revalidatePath("/", "layout");
  return { error: null, claimed: username };
}

export interface ChangeUsernameState {
  error: string | null;
  /** Set once a change has gone through — the new username. */
  changedTo: string | null;
}

export interface UsernameAvailability {
  /** null while the name itself isn't valid — see `error`. */
  available: boolean | null;
  error?: string;
}

/** The live "is this free?" check under the username field. The format
 * rules come first, so a name that could never be saved isn't reported
 * as available. Your own current name counts as yours, not taken. */
export async function checkUsernameAvailabilityAction(raw: string): Promise<UsernameAvailability> {
  const username = raw.trim();
  const error = validateUsername(username);
  if (error) return { available: null, error };

  const { supabase, user } = await requireUser();
  const existing = await getProfileByUsername(supabase, username);
  return { available: !existing || existing.id === user.id };
}

/** Changes the signed-in person's @username from Settings → Edit Profile.
 * Checked again here, not just trusted from the live check: someone else
 * can take the name between the check and the tap. The unique constraint
 * on profiles.username is the final word either way. */
export async function changeUsernameAction(
  _prevState: ChangeUsernameState,
  formData: FormData,
): Promise<ChangeUsernameState> {
  const username = String(formData.get("username") ?? "").trim();
  const error = validateUsername(username);
  if (error) return { error, changedTo: null };

  const { supabase, user } = await requireUser();
  const current = await getProfileByUserId(supabase, user.id);
  if (current?.username === username) return { error: "That's already your username.", changedTo: null };

  const existing = await getProfileByUsername(supabase, username);
  if (existing && existing.id !== user.id) return { error: "That username is taken.", changedTo: null };

  try {
    await updateProfileUsername(supabase, user.id, username);
  } catch (err) {
    const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? "");
    if (message.toLowerCase().includes("duplicate")) return { error: "That username is taken.", changedTo: null };
    return { error: "Couldn't change your username. Try again.", changedTo: null };
  }

  if (current) revalidatePath(`/u/${current.username}`);
  revalidatePath(`/u/${username}`);
  revalidatePath("/settings/profile");
  revalidatePath("/settings");
  return { error: null, changedTo: username };
}

export interface UpdateDisplayNameState {
  error: string | null;
  saved?: boolean;
}

export async function updateDisplayNameAction(
  _prevState: UpdateDisplayNameState,
  formData: FormData,
): Promise<UpdateDisplayNameState> {
  const displayName = String(formData.get("displayName") ?? "");
  const error = validateDisplayName(displayName);
  if (error) return { error };

  const { supabase, user } = await requireUser();
  try {
    const profile = await updateProfileDisplayName(supabase, user.id, displayName.trim() || null);
    revalidatePath(`/u/${profile.username}`);
    revalidatePath("/settings/profile");
  } catch (err) {
    console.error("updateDisplayNameAction failed:", err);
    return { error: "Couldn't save your name. Try again." };
  }
  return { error: null, saved: true };
}
