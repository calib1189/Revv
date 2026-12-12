import { useId } from "react";

// The S mark (posters/assets/s-mark.svg).
const S_PATH =
  "M116.69,7.45 A32.00,32.00 0 0 1 137.22,0.00 L324.40,0.00 L276.60,42.00 L144.00,42.00 L111.20,74.80 L174.20,120.00 L100.10,120.00 L51.51,84.65 A14.00,14.00 0 0 1 50.76,62.59 Z M154.40,78.00 L241.00,78.00 L280.46,107.61 A16.00,16.00 0 0 1 281.05,132.74 L203.21,197.08 A4.00,4.00 0 0 1 200.66,198.00 L112.20,198.00 L218.00,123.40 Z";
const SLASH_PATH = "M86.40,134.00 L151.40,134.00 L65.00,198.00 L0.00,198.00 Z";
// Each closed shape gets its own lap (one dash pattern across several
// shapes draws faintly on the later ones in Chrome).
const S_TOP = S_PATH.slice(0, S_PATH.indexOf(" M154.40"));
const S_BOTTOM = S_PATH.slice(S_PATH.indexOf(" M154.40") + 1);
const LAPS = [S_TOP, S_BOTTOM, SLASH_PATH];

/**
 * SORZA's loading mark: the logo, dimmed, with a beam of light lapping
 * the outline of every part of it (both halves of the S and the slash,
 * staggered like cars on a circuit) and a soft sheen drifting across, on
 * one seamless 1.8s loop. Pure SVG and CSS (globals.css, .sl-*), so it
 * runs on the compositor. With reduced motion it's the still mark,
 * breathing.
 */
export function SorzaLoader({ className = "h-10 w-10", label = "Loading" }: { className?: string; label?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="-24 -60 372 318" className={`sl-root ${className}`} role="status" aria-label={label} overflow="visible">
      <defs>
        <clipPath id={`${id}-mark`}>
          <path d={S_PATH} />
          <path d={SLASH_PATH} />
        </clipPath>
        <linearGradient id={`${id}-shine`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="0.32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* the mark, dim, so the shape always reads */}
      <path d={S_PATH} fill="currentColor" className="sl-ghost" />
      <path d={SLASH_PATH} fill="#e1141f" className="sl-ghost-slash" />

      {/* a soft sheen drifting across, at the mark's slant */}
      <g clipPath={`url(#${id}-mark)`}>
        <g className="sl-shine">
          <rect x="-160" y="-40" width="200" height="280" fill={`url(#${id}-shine)`} transform="skewX(-38)" />
        </g>
      </g>

      {/* a beam lapping each part of the logo, a third of a lap apart */}
      {LAPS.map((d, i) => (
        <g key={i} className={`sl-lap sl-lap-${i}`}>
          <path d={d} pathLength={100} className="sl-beam sl-beam-glow" />
          <path d={d} pathLength={100} className="sl-beam" />
          <path d={d} pathLength={100} className="sl-beam sl-beam-tail" />
        </g>
      ))}
    </svg>
  );
}
