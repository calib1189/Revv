import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { listSavedPosts } from "@/lib/db/saves";
import { composeThumbnails } from "@/lib/feed/compose-thumbnails";
import { PostThumbnailGrid } from "@/features/profile/post-thumbnail-grid";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BookmarkIcon } from "@/components/ui/icons";

export default async function SavedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/saved");

  const supabase = await createClient();
  const posts = await listSavedPosts(supabase, user.id);
  // A grid, the way saved posts look everywhere else (your profile's
  // Saved tab, Instagram): a full card per post made a few saves a long
  // scroll.
  const cards = await composeThumbnails(supabase, posts);

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <p className="text-[0.8125rem] font-medium text-muted">
        {cards.length === 0 ? "Nothing yet" : `${cards.length} ${cards.length === 1 ? "post" : "posts"}`}
      </p>
      <h1 className="mb-6 text-[2.125rem] font-bold leading-tight tracking-[-0.03em]">Saved</h1>

      {cards.length === 0 ? (
        <EmptyState
          card
          icon={<BookmarkIcon />}
          title="No saved posts"
          body="Tap the bookmark on any post to keep it here."
          action={
            <Link href="/feed">
              <Button className="px-5">Browse the feed</Button>
            </Link>
          }
        />
      ) : (
        <div className="-mx-4 overflow-hidden sm:mx-0 sm:rounded-[14px]">
          <PostThumbnailGrid posts={cards} />
        </div>
      )}
    </div>
  );
}
