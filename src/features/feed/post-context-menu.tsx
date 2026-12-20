"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useHideBottomNav } from "@/lib/ui/use-hide-bottom-nav";
import {
  blockAuthorFromPostAction,
  deletePostAction,
  updateCaptionAction,
} from "@/features/feed/actions";
import { ReportButton } from "@/features/feed/report-button";
import { forgetFeedAuthor, forgetFeedPost } from "@/features/feed/feed-session";
import { SITE_URL } from "@/lib/site-url";
import {
  CloseIcon,
  ExternalLinkIcon,
  LinkIcon,
  ShareIcon,
  EditIcon,
  TrashIcon,
  CheckIcon,
  VolumeIcon,
  FlagIcon,
  BlockIcon,
} from "@/components/ui/icons";

const MAX_CAPTION_LENGTH = 2200;
/** Fraction of the sheet's own height a drag has to cross before
 * releasing counts as "close it" rather than "snap back open" — same
 * threshold comment-sheet.tsx uses. */
const CLOSE_THRESHOLD = 0.3;

type View = "menu" | "editCaption" | "confirmDelete" | "report" | "confirmBlock";

/** The single bottom sheet for everything you can do to a post from the
 * feed — opened by a long press on its media (swipe-slide.tsx), not a
 * persistent "..." button or a separate always-visible mute icon; both
 * of those used to sit on top of the media itself and this replaces
 * both. Same drag-to-close pattern as comment-sheet.tsx. Mute and Report
 * are universal (any viewer, any post); Edit caption and Delete only
 * make sense — and only render — for a post the viewer owns. */
export function PostContextMenu({
  open,
  onClose,
  postId,
  authorId,
  authorUsername,
  caption,
  onCaptionUpdated,
  onBlocked,
  onDeleted,
  isOwnPost,
  canReport,
  showMuteToggle,
  isMuted,
  onToggleMute,
}: {
  open: boolean;
  onClose: () => void;
  postId: string;
  authorId: string;
  authorUsername: string;
  caption: string | null;
  onCaptionUpdated: (caption: string | null) => void;
  /** Called once the block has actually gone through, so the feed can
   * drop that author's posts immediately instead of on the next load. */
  onBlocked?: (authorId: string) => void;
  /** Called once your post is deleted. Without one, you're taken to the
   * feed (the post you were looking at no longer exists). */
  onDeleted?: () => void;
  isOwnPost: boolean;
  /** Reporting or blocking your own post isn't a real option, and both
   * are hidden for a logged-out viewer rather than sending them into a
   * flow that would just fail server-side. */
  canReport: boolean;
  /** Only a video post has its own native audio track to mute — a photo
   * post's attached background sound has its own separate, already-
   * visible mute control (see PhotoMedia), which this doesn't touch. */
  showMuteToggle: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("menu");
  const [draft, setDraft] = useState(caption ?? "");
  const [captionError, setCaptionError] = useState<string | null>(null);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [isPending, startTransition] = useTransition();
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartYRef = useRef<number | null>(null);
  useHideBottomNav(open);

  function close() {
    onClose();
    setView("menu");
    setCaptionError(null);
    setBlockError(null);
    setDeleteError(null);
    setCopyStatus("idle");
  }

  // Escape closes it on a keyboard, like every other sheet.
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function openEditCaption() {
    setDraft(caption ?? "");
    setView("editCaption");
  }

  function handleDragStart(e: React.PointerEvent<HTMLDivElement>) {
    // Same as comment-sheet.tsx: capturing a press that began on a button
    // in this header retargets its click to the header.
    if ((e.target as HTMLElement).closest("button")) return;
    dragStartYRef.current = e.clientY;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleDragMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartYRef.current === null) return;
    setDragY(Math.max(0, e.clientY - dragStartYRef.current));
  }

  function handleDragEnd() {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    const sheetHeight = sheetRef.current?.offsetHeight ?? 0;
    const shouldClose = sheetHeight > 0 && dragY > sheetHeight * CLOSE_THRESHOLD;
    setIsDragging(false);
    setDragY(0);
    if (shouldClose) close();
  }

  async function handleCopyLink() {
    const url = `${SITE_URL}/p/${postId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
    setTimeout(() => setCopyStatus("idle"), 1500);
  }

  async function handleShare() {
    const url = `${SITE_URL}/p/${postId}`;
    if (navigator.share) {
      try {
        await navigator.share({ url });
      } catch {
        // Dismissed the native sheet — not an error.
      }
      close();
      return;
    }
    await handleCopyLink();
  }

  function handleGoToPost() {
    close();
    router.push(`/p/${postId}`);
  }

  function handleBlock() {
    setBlockError(null);
    startTransition(async () => {
      const result = await blockAuthorFromPostAction(authorId, authorUsername, postId).catch(() => ({
        error: "Couldn't block that account. Try again in a bit.",
      }));
      if (result.error) {
        setBlockError(result.error);
        return;
      }
      forgetFeedAuthor(authorId);
      onBlocked?.(authorId);
      close();
    });
  }

  function handleDelete() {
    setDeleteError(null);
    startTransition(async () => {
      const result = await deletePostAction(postId).catch(() => ({ error: "Couldn't delete that post. Try again." }));
      if (result.error) {
        setDeleteError(result.error);
        return;
      }
      forgetFeedPost(postId);
      close();
      if (onDeleted) onDeleted();
      else router.replace("/feed");
    });
  }

  function handleSaveCaption() {
    setCaptionError(null);
    startTransition(async () => {
      const result = await updateCaptionAction(postId, draft).catch(() => ({
        error: "Couldn't update that caption. Try again.",
      }));
      if (result.error) {
        setCaptionError(result.error);
        return;
      }
      onCaptionUpdated(draft.trim() || null);
      close();
    });
  }

  if (!open) return null;

  // Portalled to <body>, same reason as the comment sheet: inside the feed
  // slide it couldn't reach past the tab bar, which stayed showing under it.
  return createPortal(
    <div data-no-edge-swipe className="fixed inset-0 z-[75]">
      <div
        aria-hidden="true"
        className="animate-fade-in absolute inset-0 bg-black/40"
        onClick={close}
      />

      <div
        ref={sheetRef}
        role="dialog"
        aria-label="Post options"
        // `translate`, not `transform`: the entry animation holds the
        // transform, and would override a drag written there.
        style={isDragging ? { translate: `0 ${dragY}px` } : undefined}
        className={`animate-sheet-up absolute inset-x-0 bottom-0 mx-auto flex max-w-lg flex-col rounded-t-[22px] bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.35)] ${
          isDragging ? "" : "transition-[translate] duration-300 ease-[var(--ease-ios)]"
        }`}
      >
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex flex-shrink-0 touch-none flex-col items-center gap-3 pb-1 pt-2.5"
        >
          <span className="h-1 w-9 rounded-full bg-foreground/20" />
          {view === "menu" && (
            <div className="flex w-full items-center justify-between px-5">
              <span className="text-sm font-semibold text-foreground">Post options</span>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-foreground"
              >
                <CloseIcon className="h-[18px] w-[18px]" />
              </button>
            </div>
          )}
        </div>

        {view === "menu" && (
          <div className="flex flex-col gap-1 px-3 pb-2 pt-2">
            {showMuteToggle && (
              <SheetRow
                icon={(props) => <VolumeIcon muted={isMuted} {...props} />}
                label={isMuted ? "Unmute" : "Mute"}
                onClick={onToggleMute}
              />
            )}
            {canReport && (
              <SheetRow icon={FlagIcon} label="Report" onClick={() => setView("report")} />
            )}
            {canReport && (
              <SheetRow
                icon={BlockIcon}
                label={`Block @${authorUsername}`}
                tone="danger"
                onClick={() => setView("confirmBlock")}
              />
            )}
            {(showMuteToggle || canReport) && <div className="my-1 h-px bg-foreground/10" />}
            <SheetRow icon={ExternalLinkIcon} label="Go to post" onClick={handleGoToPost} />
            <SheetRow
              icon={LinkIcon}
              label={
                copyStatus === "copied" ? "Link copied" : copyStatus === "failed" ? "Couldn't copy" : "Copy link"
              }
              tone={copyStatus === "copied" ? "success" : copyStatus === "failed" ? "danger" : "default"}
              onClick={handleCopyLink}
            />
            <SheetRow icon={ShareIcon} label="Share" onClick={handleShare} />
            {isOwnPost && (
              <>
                <SheetRow icon={EditIcon} label="Edit caption" onClick={openEditCaption} />
                <div className="my-1 h-px bg-foreground/10" />
                <SheetRow
                  icon={TrashIcon}
                  label="Delete post"
                  tone="danger"
                  onClick={() => setView("confirmDelete")}
                />
              </>
            )}
          </div>
        )}

        {view === "report" && (
          <div className="flex flex-col gap-3 px-5 pb-3 pt-1">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView("menu")}
                className="text-sm text-muted hover:text-foreground"
              >
                Back
              </button>
              <span className="text-sm font-semibold text-foreground">Report post</span>
              <span className="w-9" />
            </div>
            <ReportButton targetType="post" targetId={postId} defaultOpen />
          </div>
        )}

        {view === "confirmBlock" && (
          <div className="flex flex-col gap-3 px-5 pb-3 pt-1">
            <p className="text-center text-sm text-foreground/80">
              Block @{authorUsername}? Their posts disappear from your feed right away, and
              neither of you can follow or message the other. We&apos;ll also flag this post for
              review. You can unblock from their profile.
            </p>
            {blockError && <p className="text-center text-sm text-danger">{blockError}</p>}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setView("menu")}
                className="flex-1 rounded-full bg-foreground/10 py-2.5 text-sm font-medium text-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleBlock}
                className="flex-1 rounded-full bg-danger py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {isPending ? "Blocking…" : "Block"}
              </button>
            </div>
          </div>
        )}

        {view === "editCaption" && (
          <div className="flex flex-col gap-3 px-5 pb-3 pt-1">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView("menu")}
                className="text-sm text-muted hover:text-foreground"
              >
                Cancel
              </button>
              <span className="text-sm font-semibold text-foreground">Edit caption</span>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveCaption}
                className="text-sm font-semibold text-accent disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Save"}
              </button>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_CAPTION_LENGTH}
              rows={4}
              autoFocus
              placeholder="Write a caption…"
              className="glass-inset w-full resize-none rounded-2xl px-3.5 py-3 text-sm text-foreground placeholder:text-muted"
            />
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{captionError}</span>
              <span>
                {draft.length}/{MAX_CAPTION_LENGTH}
              </span>
            </div>
          </div>
        )}

        {view === "confirmDelete" && (
          <div className="flex flex-col gap-3 px-5 pb-3 pt-1">
            <p className="text-center text-sm text-foreground/80">
              Delete this post? This can&apos;t be undone.
            </p>
            {deleteError && <p className="text-center text-sm text-danger">{deleteError}</p>}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setView("menu")}
                className="flex-1 rounded-full bg-foreground/10 py-2.5 text-sm font-medium text-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDelete}
                className="flex-1 rounded-full bg-danger py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function SheetRow({
  icon: Icon,
  label,
  onClick,
  tone = "default",
}: {
  icon: (props: { className?: string }) => React.ReactNode;
  label: string;
  onClick: () => void;
  tone?: "default" | "danger" | "success";
}) {
  const toneClass =
    tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-foreground";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3.5 rounded-2xl px-3.5 py-3 text-left text-[0.95rem] font-medium transition-colors hover:bg-foreground/[0.06] active:bg-foreground/10 ${toneClass}`}
    >
      {tone === "success" ? <CheckIcon className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
      {label}
    </button>
  );
}
