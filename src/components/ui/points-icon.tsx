import Image from "next/image";

/** The SORZA Coin, wherever an amount of Coins or a balance is shown.
 * Sized by className like the line icons (h-4 w-4); `large` loads the
 * bigger file for hero use (the garage reveal, the wallet). */
export function PointsIcon({ className = "h-4 w-4", large = false }: { className?: string; large?: boolean }) {
  const size = large ? 256 : 64;
  return (
    <Image
      src={`/brand/sorza-points-${size}.webp`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      unoptimized
      draggable={false}
      className={`inline-block flex-shrink-0 select-none ${className}`}
    />
  );
}
