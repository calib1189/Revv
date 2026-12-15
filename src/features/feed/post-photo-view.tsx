"use client";

import { useState } from "react";
import { FittedPhoto, frameRatio } from "@/components/ui/fitted-photo";
import { Button } from "@/components/ui/button";
import { HotspotLayer, type HotspotWithInfo } from "@/features/feed/hotspot-layer";
import type { BuildPart } from "@/lib/db/build-parts";

export interface PhotoWithHotspots {
  mediaId: string;
  url: string;
  width?: number | null;
  height?: number | null;
  hotspots: HotspotWithInfo[];
}

export function PostPhotoView({
  postId,
  photos,
  isOwner,
  canTag,
  availableParts,
}: {
  postId: string;
  photos: PhotoWithHotspots[];
  isOwner: boolean;
  canTag: boolean;
  availableParts: BuildPart[];
}) {
  const [isTagging, setIsTagging] = useState(false);
  const [index, setIndex] = useState(0);

  if (photos.length === 0) return null;
  const frame = frameRatio(photos[0].width, photos[0].height);

  return (
    <div>
      <div className="relative overflow-hidden sm:rounded-[20px]">
        <div
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.clientWidth === 0) return;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {photos.map((photo, i) => (
            <div
              key={photo.mediaId}
              className="relative w-full flex-shrink-0 snap-center"
              style={{ aspectRatio: `1 / ${frame}` }}
            >
              <FittedPhoto
                src={photo.url}
                width={photo.width}
                height={photo.height}
                sizes="(min-width: 640px) 600px, 100vw"
                priority={i === 0}
              >
                <HotspotLayer
                  postId={postId}
                  mediaId={photo.mediaId}
                  hotspots={photo.hotspots}
                  isOwner={isOwner}
                  isTagging={isTagging}
                  availableParts={availableParts}
                />
              </FittedPhoto>
            </div>
          ))}
        </div>

        {photos.length > 1 && (
          <>
            <div
              aria-label={`Photo ${index + 1} of ${photos.length}`}
              className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5"
            >
              {photos.map((photo, i) => (
                <span
                  key={photo.mediaId}
                  className={`h-1.5 rounded-full shadow-[0_0_3px_rgb(0_0_0/0.5)] transition-all duration-300 ease-[var(--ease-ios)] ${
                    i === index ? "w-4 bg-white" : "w-1.5 bg-white/50"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {canTag && (
        <div className="px-4 pb-1 pt-3 sm:px-0">
          <Button
            type="button"
            variant={isTagging ? "primary" : "secondary"}
            className="px-3 py-1.5 text-sm"
            onClick={() => setIsTagging((v) => !v)}
          >
            {isTagging ? "Done tagging" : "Tag parts"}
          </Button>
          {isTagging && (
            <p className="mt-1.5 text-xs text-muted">
              Tap anywhere on the photo to tag a mod.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
