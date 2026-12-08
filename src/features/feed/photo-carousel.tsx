"use client";

import { useRef, useState } from "react";
import { FittedPhoto, frameRatio } from "@/components/ui/fitted-photo";

export interface CarouselPhoto {
  url: string;
  width?: number | null;
  height?: number | null;
}

export function PhotoCarousel({ photos }: { photos: CarouselPhoto[] }) {
  const [index, setIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  function handleScroll() {
    const el = containerRef.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  if (photos.length === 0) return null;
  const frame = frameRatio(photos[0].width, photos[0].height);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {photos.map((photo, i) => (
          <div key={i} className="relative w-full flex-shrink-0 snap-center" style={{ aspectRatio: `1 / ${frame}` }}>
            <FittedPhoto
              src={photo.url}
              width={photo.width}
              height={photo.height}
              sizes="(min-width: 640px) 600px, 100vw"
              priority={i === 0}
            />
          </div>
        ))}
      </div>

      {photos.length > 1 && (
        <div className="absolute right-3 top-[calc(var(--slide-top-inset,0px)+0.75rem)] rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
          {index + 1}/{photos.length}
        </div>
      )}
    </div>
  );
}
