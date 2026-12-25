import { CSSProperties, memo } from "react";

type Point = [number, number];
type Segment = [Point, Point, Point, Point];

const STRANDS: { segments: Segment[]; bulbs: number }[] = [
  {
    segments: [
      [[-25, -15], [140, 132], [320, 130], [510, 42]],
      [[510, 42], [690, -28], [840, 25], [1025, 112]],
    ],
    bulbs: 48,
  },
  {
    segments: [
      [[-15, -28], [2, 98], [62, 190], [174, 148]],
      [[174, 148], [235, 118], [268, 66], [296, 18]],
    ],
    bulbs: 20,
  },
  {
    segments: [
      [[710, 16], [750, 92], [820, 177], [898, 145]],
      [[898, 145], [963, 122], [1008, 73], [1020, -8]],
    ],
    bulbs: 19,
  },
];

const LED_COLORS = ["#FF4D73", "#FFD65A", "#6DE9AA", "#69DAFF", "#B99BFF", "#FF9D56"];

function bezier([a, b, c, d]: Segment, t: number): Point {
  const u = 1 - t;
  return [
    u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  ];
}

function pathFor(segments: Segment[]): string {
  return segments.map(([a, b, c, d], i) =>
    `${i === 0 ? `M${a[0]} ${a[1]}` : ""}C${b[0]} ${b[1]} ${c[0]} ${c[1]} ${d[0]} ${d[1]}`
  ).join(" ");
}

function bulbsFor(strand: { segments: Segment[]; bulbs: number }) {
  const points: Point[] = [];
  for (let i = 0; i < strand.bulbs; i++) {
    const t = (i + 0.5) / strand.bulbs;
    const part = t * strand.segments.length;
    const segment = Math.min(strand.segments.length - 1, Math.floor(part));
    points.push(bezier(strand.segments[segment], part - segment));
  }
  return points;
}

/** A curved fir branch with a layered needle fringe. */
function FirBranch() {
  const needlePaths: string[] = [];
  for (let x = -10; x <= 1010; x += 16) {
    const y = 10 + 10 * Math.exp(-(((x - 500) / 430) ** 2)) + (x % 48 === 0 ? 3 : 0);
    const length = 8 + ((x * 7) % 7);
    needlePaths.push(`M${x} ${y}l${-length * 0.42} ${length}M${x} ${y}l${length * 0.42} ${length}`);
    if (x % 48 === 0) needlePaths.push(`M${x} ${y}l0 ${length + 3}`);
  }
  const branch = "M-20 10C180 30 340 2 500 14C660 26 820 4 1020 18";
  return (
    <g data-testid="fir-branch">
      <path d={branch} fill="none" stroke="var(--fir-dark)" strokeWidth="11" strokeLinecap="round" />
      <path d={branch} fill="none" stroke="var(--fir-main)" strokeWidth="7" strokeLinecap="round" />
      <path d={branch} fill="none" stroke="var(--fir-light)" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" transform="translate(0 -2)" />
      <path
        d={needlePaths.join(" ")}
        fill="none"
        stroke="var(--fir-light)"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M-20 18C180 38 340 10 500 22C660 34 820 12 1020 26"
        fill="none"
        stroke="var(--fir-dark)"
        strokeWidth="1.2"
        opacity="0.55"
      />
    </g>
  );
}

const HANGERS = [
  { x: 88, length: 86, kind: "bauble", color: "#FF5C7A", size: 18 },
  { x: 186, length: 132, kind: "candy", color: "#FFD65A", size: 19 },
  { x: 296, length: 104, kind: "bauble", color: "#69DAFF", size: 16 },
  { x: 416, length: 146, kind: "candy", color: "#FF8FC7", size: 18 },
  { x: 522, length: 92, kind: "bauble", color: "#FFD65A", size: 17 },
  { x: 638, length: 128, kind: "candy", color: "#7BE7A8", size: 19 },
  { x: 748, length: 100, kind: "bauble", color: "#B99BFF", size: 16 },
  { x: 858, length: 142, kind: "candy", color: "#FF9D56", size: 18 },
  { x: 946, length: 88, kind: "bauble", color: "#FF5C7A", size: 17 },
] as const;

function Hanger({ x, length, kind, color, size }: (typeof HANGERS)[number]) {
  const top = 10 + 10 * Math.exp(-(((x - 500) / 430) ** 2));
  const style = {
    left: `${x / 10}%`,
    top: `${top / 2.4}%`,
    height: `${length / 2.4}%`,
    "--ornament": color,
    "--ornament-size": `${size}px`,
    animationDelay: `${-(x % 7)}s`,
  } as CSSProperties;
  return (
    <div data-testid={kind === "candy" ? "hanging-candy" : "hanging-bauble"} className="holiday-hanger" style={style}>
      <span className="holiday-string" />
      {kind === "bauble" ? (
        <span className="holiday-bauble" />
      ) : (
        <svg className="holiday-candy" viewBox="0 0 64 34" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <clipPath id={`candy-${x}`}>
              <rect x="15" y="5" width="34" height="24" rx="12" />
            </clipPath>
          </defs>
          <path d="M19 17 4 6v22Z" fill={color} stroke="#FFF" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M45 17l15-11v22Z" fill={color} stroke="#FFF" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="15" y="5" width="34" height="24" rx="12" fill={color} stroke="#FFF" strokeWidth="1.6" />
          <g clipPath={`url(#candy-${x})`} stroke="#FFF" strokeWidth="4" opacity="0.72">
            <path d="M21 3l9 28M31 3l9 28M41 3l9 28" />
          </g>
          <path d="M19 17 4 6v22Z" fill="none" stroke="#FFF" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M45 17l15-11v22Z" fill="none" stroke="#FFF" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

const BACKGROUND_SNOWFLAKES = [
  { x: 7, y: 20, size: 34, opacity: 0.12, delay: "0s" },
  { x: 15, y: 45, size: 22, opacity: 0.09, delay: "-1.2s" },
  { x: 25, y: 74, size: 40, opacity: 0.08, delay: "-2s" },
  { x: 38, y: 34, size: 18, opacity: 0.13, delay: "-0.6s" },
  { x: 48, y: 82, size: 26, opacity: 0.1, delay: "-1.6s" },
  { x: 58, y: 26, size: 30, opacity: 0.11, delay: "-2.4s" },
  { x: 70, y: 58, size: 20, opacity: 0.09, delay: "-0.9s" },
  { x: 81, y: 18, size: 36, opacity: 0.1, delay: "-1.8s" },
  { x: 90, y: 48, size: 24, opacity: 0.12, delay: "-0.3s" },
  { x: 96, y: 80, size: 30, opacity: 0.08, delay: "-2.2s" },
] as const;

const FALLING_SNOW = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37.7 + 4) % 100,
  delay: -((i * 1.37) % 12),
  duration: 8 + (i % 5) * 1.4,
  size: 2.4 + (i % 4) * 0.75,
  drift: i % 2 ? 16 : -18,
}));

function Snowflake({ x, y, size, opacity, delay }: (typeof BACKGROUND_SNOWFLAKES)[number]) {
  return (
    <svg
      className="holiday-snowflake"
      data-testid="background-snowflake"
      viewBox="0 0 48 48"
      style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, opacity, animationDelay: delay } as CSSProperties}
      aria-hidden="true"
    >
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M24 4v40M6 14l36 20M42 14L6 34" />
        <path d="M24 4l-4 5m4-5 4 5M24 44l-4-5m4 5 4-5M6 14l6 1m-6-1 1 6M42 34l-6-1m6 1-1-6M42 14l-6 1m6-1-1 6M6 34l6-1m-6 1 1-6" />
      </g>
    </svg>
  );
}

/** Fine LED bulbs on uneven strands. The wires are SVG; bulbs stay perfectly round at any viewport width. */
const HolidayGarland = memo(function HolidayGarland() {
  let bulbIndex = 0;
  return (
    <>
      <div className="holiday-snow" aria-hidden="true" data-testid="falling-snow">
        {FALLING_SNOW.map((flake, i) => (
          <span
            key={i}
            className="holiday-falling-flake"
            style={{
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              animationDelay: `${flake.delay}s`,
              animationDuration: `${flake.duration}s`,
              "--drift": `${flake.drift}px`,
            } as CSSProperties}
          />
        ))}
      </div>
      <div className="holiday-snowflakes" aria-hidden="true">
        {BACKGROUND_SNOWFLAKES.map((flake) => <Snowflake key={`${flake.x}-${flake.y}`} {...flake} />)}
      </div>
      <div className="holiday-garland" aria-hidden="true" data-testid="holiday-garland">
        <svg className="holiday-wires" viewBox="0 0 1000 240" preserveAspectRatio="none">
          <FirBranch />
          {STRANDS.map((strand, i) => (
            <path key={i} d={pathFor(strand.segments)} fill="none" stroke="var(--holiday-wire)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {HANGERS.map((hanger) => <Hanger key={hanger.x} {...hanger} />)}
        {STRANDS.map((strand, i) => (
          <div key={i}>
            {bulbsFor(strand).map(([x, y], j) => {
              const index = bulbIndex++;
              const style = {
                left: `${x / 10}%`,
                top: `${y / 2.4}%`,
                "--led": LED_COLORS[index % LED_COLORS.length],
                "--led-size": `${index % 4 === 0 ? 5.2 : 4.4}px`,
                animationDelay: `${-((index * 0.31) % 3)}s`,
              } as CSSProperties;
              return <span key={j} className="holiday-led" style={style} />;
            })}
          </div>
        ))}
      </div>
    </>
  );
});

export default HolidayGarland;
