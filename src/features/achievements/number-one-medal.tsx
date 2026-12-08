// Drawn on the same 64x64 grid as every other medal, centred on (32, 32).
const C = 32;

/** A sunburst crest: alternating long and short points. */
function burst(count: number, outer: number, inner: number): string {
  const step = (Math.PI * 2) / count;
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * step - Math.PI / 2;
    const at = (angle: number, r: number) =>
      `${(C + r * Math.cos(angle)).toFixed(2)} ${(C + r * Math.sin(angle)).toFixed(2)}`;
    pts.push(at(a, i % 2 === 0 ? outer : outer - 2), at(a + step / 2, inner));
  }
  return `M${pts.join("L")}Z`;
}

const BURST = burst(24, 31.5, 26);
const FACE = "M32 9a23 23 0 1 1 0 46a23 23 0 1 1 0-46Z";

/** A four-point glint. */
function Sparkle({ x, y, r, className }: { x: number; y: number; r: number; className: string }) {
  const k = r * 0.22;
  return (
    <path
      className={className}
      d={`M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`}
      fill="#fff"
    />
  );
}

/**
 * The "#1" achievement, the rarest thing on the board, gets its own
 * medal instead of the generated one: a gold sunburst that slowly turns,
 * a crowned numeral on black enamel, a shine that sweeps the face and
 * two glints that catch the light. Motion lives in globals.css
 * (.medal-one-*) and stops for reduced motion or when `still` (a locked
 * medal in the trophy case).
 */
export function NumberOneMedal({ className, still = false }: { className?: string; still?: boolean }) {
  const id = "medal-number-one";
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className ?? ""} ${still ? "" : "medal-one"}`}
      role="img"
      aria-label="#1"
      overflow="visible"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.35" stopColor="#f5c84c" />
          <stop offset="0.6" stopColor="#c8901e" />
          <stop offset="0.8" stopColor="#f7d774" />
          <stop offset="1" stopColor="#8a5a0c" />
        </linearGradient>
        <linearGradient id={`${id}-numeral`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.45" stopColor="#f7d774" />
          <stop offset="1" stopColor="#c08a1c" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#3a2a0c" />
          <stop offset="0.55" stopColor="#17110a" />
          <stop offset="1" stopColor="#070605" />
        </radialGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={FACE} />
        </clipPath>
      </defs>

      {/* The turning sunburst. */}
      <g className="medal-one-spin">
        <path d={BURST} fill={`url(#${id}-gold)`} />
      </g>
      {/* A fixed polished bezel over it, so the turn reads as the rays
          moving behind a still frame. */}
      <circle cx={C} cy={C} r={25.5} fill={`url(#${id}-gold)`} stroke="#6b4508" strokeWidth={0.6} />

      <path d={FACE} fill={`url(#${id}-face)`} stroke="#5a3a06" strokeWidth={1} />
      <g clipPath={`url(#${id}-clip)`}>
        {/* Fine rays in the enamel. */}
        <g stroke="#f5c84c" strokeOpacity={0.12} strokeWidth={1.2}>
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <line key={i} x1={C} y1={C + 4} x2={C + 30 * Math.cos(a)} y2={C + 4 + 30 * Math.sin(a)} />;
          })}
        </g>
        <ellipse cx={C} cy={10} rx={24} ry={13} fill="#fff" fillOpacity={0.09} />
        <g transform="skewX(-18)">
          <rect className="medal-one-shine" x={-14} y={-6} width={14} height={76} fill={`url(#${id}-shine)`} />
        </g>
      </g>

      {/* Crown. */}
      <path
        d="M24.5 19.5 L23.2 12.2 L27.8 15.4 L32 10 L36.2 15.4 L40.8 12.2 L39.5 19.5 Z"
        fill={`url(#${id}-numeral)`}
        stroke="#5a3a06"
        strokeWidth={0.6}
        strokeLinejoin="round"
      />
      <circle cx={32} cy={10} r={1.1} fill="#fff6d6" />

      <text
        x={C}
        y={47.5}
        textAnchor="middle"
        fontSize={27}
        fontWeight={800}
        fontFamily="var(--font-sans), system-ui, sans-serif"
        letterSpacing={-1}
        fill={`url(#${id}-numeral)`}
        stroke="#4a3005"
        strokeWidth={0.7}
        paintOrder="stroke"
      >
        1
      </text>

      <Sparkle x={53} y={11} r={4.2} className="medal-one-twinkle" />
      <Sparkle x={10} y={50} r={3} className="medal-one-twinkle medal-one-twinkle-late" />
    </svg>
  );
}
