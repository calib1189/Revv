import Image from "next/image";
import type { ReactNode } from "react";

/** A photo shown whole, never cropped: it sits centered at its own shape
 * inside whatever frame it's given, and a blurred copy of itself fills the
 * rest (the backdrop is the same file, so no extra download). Overlays
 * passed as children (part hotspots) are laid over the photo itself, not
 * the frame, so their percentages keep landing on the right spot.
 *
 * The parent sets the frame's size; this fills it. */
export function FittedPhoto({
  src,
  width,
  height,
  sizes,
  priority,
  children,
}: {
  src: string;
  width?: number | null;
  height?: number | null;
  sizes: string;
  priority?: boolean;
  children?: ReactNode;
}) {
  const ratio = width && height ? width / height : null;

  return (
    <div className="absolute inset-0 overflow-hidden bg-black [container-type:size]">
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        aria-hidden
        className="scale-110 object-cover opacity-50 blur-2xl"
      />
      {ratio ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative" style={{ width: `min(100cqw, ${ratio} * 100cqh)`, aspectRatio: ratio }}>
            <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
            {children}
          </div>
        </div>
      ) : (
        <>
          <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-contain" />
          {children}
        </>
      )}
    </div>
  );
}

/** The frame's height over width for a set of photos: the first photo's
 * own shape, kept between a wide 16:9 and a tall 4:5 so one odd photo
 * can't make the post huge or a sliver. Square when the size is unknown. */
export function frameRatio(width?: number | null, height?: number | null): number {
  if (!width || !height) return 1;
  return Math.min(1.25, Math.max(9 / 16, height / width));
}
