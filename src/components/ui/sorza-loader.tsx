import { useId } from "react";

// The S mark (posters/assets/s-mark.svg), split so each part can move.
const S_PATH =
  "M116.69,7.45 A32.00,32.00 0 0 1 137.22,0.00 L324.40,0.00 L276.60,42.00 L144.00,42.00 L111.20,74.80 L174.20,120.00 L100.10,120.00 L51.51,84.65 A14.00,14.00 0 0 1 50.76,62.59 Z M154.40,78.00 L241.00,78.00 L280.46,107.61 A16.00,16.00 0 0 1 281.05,132.74 L203.21,197.08 A4.00,4.00 0 0 1 200.66,198.00 L112.20,198.00 L218.00,123.40 Z";
// its two halves, so each gets its own lap (one dash pattern across both
// draws faintly on the second in Chrome)
const S_TOP = S_PATH.slice(0, S_PATH.indexOf(" M154.40"));
const S_BOTTOM = S_PATH.slice(S_PATH.indexOf(" M154.40") + 1);
const SLASH_PATH = "M86.40,134.00 L151.40,134.00 L65.00,198.00 L0.00,198.00 Z";

/**
 * SORZA's loading mark. Not a spinning logo: two beams of light lap the
 * outline of the S like cars on a circuit, a shine sweeps across it at
 * the mark's own slant, and the red slash launches in on speed streaks,
 * on one seamless 1.8s loop. Pure SVG and CSS (globals.css, .sl-*), so
 * it runs on the compositor and costs nothing to show. With reduced
 * motion it's the still mark, breathing.
 */
export function SorzaLoader({ className = "h-10 w-10", label = "Loading" }: { className?: string; label?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="-24 -60 372 318" className={`sl-root ${className}`} role="status" aria-label={label} overflow="visible">
      <defs>
        <clipPath id={`${id}-s`}>
          <path d={S_PATH} />
        </clipPath>
        <linearGradient id={`${id}-shine`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-streak`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#ff2a36" stopOpacity="0" />
          <stop offset="1" stopColor="#ff2a36" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* the mark, dim, so the shape always reads */}
      <path d={S_PATH} fill="currentColor" className="sl-ghost" />

      {/* the shine, crossing at the mark's slant, inside the S only */}
      <g clipPath={`url(#${id}-s)`}>
        <g className="sl-shine">
          <rect x="-60" y="-40" width="90" height="280" fill={`url(#${id}-shine)`} transform="skewX(-38)" />
        </g>
      </g>

      {/* a beam lapping each half of the S, half a lap apart, like cars on a circuit */}
      {[S_TOP, S_BOTTOM].map((d, i) => (
        <g key={i} className={i === 1 ? "sl-lap-b" : undefined}>
          <path d={d} pathLength={100} className="sl-beam sl-beam-glow" />
          <path d={d} pathLength={100} className="sl-beam" />
          <path d={d} pathLength={100} className="sl-beam sl-beam-tail" />
        </g>
      ))}

      {/* the slash, launching in on streaks */}
      <g className="sl-streaks">
        <rect x="-40" y="146" width="96" height="6" rx="3" fill={`url(#${id}-streak)`} className="sl-streak" />
        <rect x="-70" y="166" width="120" height="5" rx="2.5" fill={`url(#${id}-streak)`} className="sl-streak sl-streak-2" />
        <rect x="-50" y="184" width="80" height="4" rx="2" fill={`url(#${id}-streak)`} className="sl-streak sl-streak-3" />
      </g>
      <path d={SLASH_PATH} fill="#e1141f" className="sl-slash" />
    </svg>
  );
}
