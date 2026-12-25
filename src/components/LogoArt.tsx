import { familyFor } from "../game/palette";

function Kitten({ x, y, r, color, delay }: { x: number; y: number; r: number; color: number; delay: number }) {
  const p = familyFor(color);
  return (
    <g className="cat-bob" style={{ animationDelay: `${delay}s` }}>
      {/* The narrow chest overlaps the head and stays tucked behind the box rim. */}
      <ellipse cx={x} cy={y + r * 1.24} rx={r * 0.61} ry={r * 0.96} fill={p.body} stroke={p.line} strokeWidth="3" />
      <ellipse cx={x} cy={y + r * 1.33} rx={r * 0.34} ry={r * 0.72} fill={p.belly} />
      <path d={`M${x - r * 0.82} ${y - r * 0.35} L${x - r * 0.6} ${y - r * 1.38} L${x - r * 0.08} ${y - r * 0.62} Z`} fill={p.body} stroke={p.line} strokeWidth="3" strokeLinejoin="round" />
      <path d={`M${x + r * 0.82} ${y - r * 0.35} L${x + r * 0.6} ${y - r * 1.38} L${x + r * 0.08} ${y - r * 0.62} Z`} fill={p.body} stroke={p.line} strokeWidth="3" strokeLinejoin="round" />
      <rect x={x - r} y={y - r * 0.87} width={r * 2} height={r * 1.46} rx={r * 0.4} fill={p.body} stroke={p.line} strokeWidth="3" />
      <g className="cat-eyes" style={{ animationDelay: `${delay}s` }}>
        <circle cx={x - r * 0.35} cy={y - r * 0.05} r={r * 0.09} fill={p.line} />
        <circle cx={x + r * 0.35} cy={y - r * 0.05} r={r * 0.09} fill={p.line} />
      </g>
      <ellipse cx={x - r * 0.55} cy={y + r * 0.2} rx={r * 0.16} ry={r * 0.08} fill="#F78FA8" opacity="0.55" />
      <ellipse cx={x + r * 0.55} cy={y + r * 0.2} rx={r * 0.16} ry={r * 0.08} fill="#F78FA8" opacity="0.55" />
      {/* a small kitten nose */}
      <path
        d={`M${x - r * 0.1} ${y + r * 0.15} h${r * 0.2} l${-r * 0.1} ${r * 0.14} Z`}
        fill="#EE8FA4"
        stroke={p.line}
        strokeWidth={Math.max(1, r * 0.03)}
        strokeLinejoin="round"
      />
      {/* mouth: the number 3 lying on its side */}
      <path
        d={`M${x - r * 0.25} ${y + r * 0.31} Q${x - r * 0.125} ${y + r * 0.42} ${x} ${y + r * 0.31} Q${x + r * 0.125} ${y + r * 0.42} ${x + r * 0.25} ${y + r * 0.31}`}
        fill="none"
        stroke={p.line}
        strokeWidth={Math.max(1.2, r * 0.045)}
        strokeLinecap="round"
      />
      <g transform={`translate(${x} ${y}) scale(${r / 30})`} fill="none" stroke={p.line} strokeWidth="1.1" strokeLinecap="round" opacity="0.6">
        {[-1, 1].map((side) => {
          // Keep the inner whiskers off the neighbouring kitten's face.
          const outer = (x - 150) * side > 0;
          const end = outer ? 38 : 26;
          return (
            <g key={side} transform={`scale(${side} 1)`}>
              <path d={`M18 0 L${end} ${outer ? -4 : -2}`} />
              <path d={`M19 5 H${end + 1}`} />
              <path d={`M18 10 L${end} ${outer ? 13 : 12}`} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

export function LogoArt({ holiday = false }: { holiday?: boolean } = {}) {
  const box = holiday
    ? { body: "#ED5268", edge: "#AA3047", flap: "#DC3E59", lid: "#FF8795", tape: "#FFF8F0" }
    : { body: "#E8B06A", edge: "#A9713F", flap: "#C78F4E", lid: "#F7CD92", tape: "#D9A05F" };
  return (
    <svg viewBox="0 0 300 215" className="w-full drop-shadow-lg" aria-hidden="true" data-menu-style={holiday ? "holiday" : "classic"}>
      <path d="M52 112 L26 66 L96 88 Z" fill={box.flap} stroke={box.edge} strokeWidth="3" strokeLinejoin="round" />
      <path d="M248 112 L274 66 L204 88 Z" fill={box.flap} stroke={box.edge} strokeWidth="3" strokeLinejoin="round" />
      <path d="M52 112 L96 88 H204 L248 112 Z" fill={box.edge} />
      <Kitten x={88} y={89} r={30} color={2} delay={0.2} />
      <Kitten x={150} y={85} r={34} color={0} delay={1.1} />
      <Kitten x={212} y={90} r={28} color={1} delay={0.6} />
      <path d="M48 112 h204 v72 a18 18 0 0 1 -18 18 H66 a18 18 0 0 1 -18 -18 Z" fill={box.body} stroke={box.edge} strokeWidth="4" />
      <path d="M48 112 h204 v14 H48 Z" fill={box.lid} opacity={holiday ? 0.85 : 0.7} />
      {/* Holiday wrapping has exactly one central white stripe, clipped at the bottom. */}
      <rect x="143" y="112" width="14" height={holiday ? 90 : 88} fill={box.tape} opacity={holiday ? 1 : 0.85} />
      <path d="M111 22 c-3-6-12-6-13 1 -1 6 6 10 13 15 7-5 14-9 13-15 -1-7-10-7-13-1Z" fill="#FF8FA3" className="anim-floaty" style={{ animationDelay: "0.4s" }} />
      <path d="M189 27 c-2.4-4.8-9.6-4.8-10.4 0.8 -0.8 4.8 4.8 8 10.4 12 5.6-4 11.2-7.2 10.4-12 -0.8-5.6-8-5.6-10.4-0.8Z" fill="#FFC7D9" className="anim-floaty" style={{ animationDelay: "1.4s" }} />
    </svg>
  );
}

export function PawPrint({ style, size = 42 }: { style: React.CSSProperties; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={style} className="anim-floaty pointer-events-none absolute opacity-[0.13]">
      <g fill="var(--ink)">
        <ellipse cx="12" cy="15.5" rx="5" ry="4" />
        <ellipse cx="5.5" cy="10" rx="2" ry="2.6" />
        <ellipse cx="12" cy="8" rx="2" ry="2.6" />
        <ellipse cx="18.5" cy="10" rx="2" ry="2.6" />
      </g>
    </svg>
  );
}
