import { memo, useId } from "react";
import { Cell, Terrain as TerrainKind } from "../game/types";
import { outlinePath } from "./shape";

const YARN: [string, string][] = [
  ["#C9A6F0", "#9C76CF"],
  ["#FF9FB4", "#E1708C"],
  ["#8FD8BC", "#5FB394"],
  ["#FFC58A", "#E89A52"],
  ["#9CCBF2", "#6AA3D6"],
];

function YarnBall({ x, y, size }: { x: number; y: number; size: number }) {
  const [c1, c2] = YARN[(x * 3 + y * 5) % YARN.length];
  const id = `yb-${x}-${y}`;
  const flip = (x + y) % 2 ? -1 : 1;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <clipPath id={id}>
          <circle cx="50" cy="52" r="38" />
        </clipPath>
      </defs>
      <ellipse cx="50" cy="90" rx="30" ry="6" fill="#000" opacity="0.13" />
      <circle cx="50" cy="52" r="38" fill={c1} stroke={c2} strokeWidth="3.5" />
      <g clipPath={`url(#${id})`} fill="none" stroke={c2} strokeWidth="3.2" strokeLinecap="round" opacity="0.8">
        <path d="M8 38 Q50 6 92 38" />
        <path d="M6 56 Q50 24 94 56" />
        <path d="M10 76 Q50 44 90 76" />
        <path d={flip > 0 ? "M28 12 Q62 50 32 92" : "M72 12 Q38 50 68 92"} />
        <path d={flip > 0 ? "M46 10 Q80 50 50 94" : "M54 10 Q20 50 50 94"} />
      </g>
      <ellipse cx="36" cy="34" rx="10" ry="5.5" fill="#fff" opacity="0.4" transform="rotate(-30 36 34)" />
      <path
        d={flip > 0 ? "M80 80 C94 84 98 96 84 98" : "M20 80 C6 84 2 96 16 98"}
        fill="none"
        stroke={c2}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Tuft({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x} ${y}q-1-5-4.5-7M${x} ${y}q0-6 .5-9.5M${x} ${y}q1.5-5 5-6.5`}
      fill="none"
      stroke="#69A94A"
      strokeWidth="2"
      strokeLinecap="round"
    />
  );
}

function Flower({ x, y, petal }: { x: number; y: number; petal: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx="0" cy="-3.1" r="2.4" fill={petal} transform={`rotate(${a})`} />
      ))}
      <circle r="1.9" fill="#FFD54F" />
    </g>
  );
}

/** Lawn decorations in an 80×80 tile that covers 2×2 cells. */
function LawnTile() {
  return (
    <>
      <rect width="80" height="80" fill="#B2DE86" />
      <g fill="#BEE693">
        <ellipse cx="22" cy="24" rx="15" ry="11" />
        <ellipse cx="58" cy="56" rx="16" ry="12" />
      </g>
      <Tuft x={13} y={20} />
      <Tuft x={29} y={33} />
      <Flower x={61} y={17} petal="#FFFFFF" />
      <Tuft x={51} y={32} />
      <Flower x={15} y={65} petal="#FFC4D6" />
      <Tuft x={29} y={55} />
      <Tuft x={55} y={57} />
      <Tuft x={68} y={71} />
    </>
  );
}

/** Sand grains and ripples in a 40×40 tile that covers one cell. */
function SandTile() {
  return (
    <>
      <rect width="40" height="40" fill="#F2DBA8" />
      <g fill="#E0C07E">
        <circle cx="7" cy="9" r="1.6" />
        <circle cx="24" cy="6" r="1.2" />
        <circle cx="33" cy="19" r="1.7" />
        <circle cx="13" cy="24" r="1.3" />
        <circle cx="28" cy="34" r="1.5" />
        <circle cx="5" cy="36" r="1.2" />
      </g>
      <path d="M3 18 Q10 13 17 18 T31 18" stroke="#E9CF98" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <ellipse cx="20" cy="30" rx="3.2" ry="2.2" fill="#D5B26C" opacity="0.7" />
    </>
  );
}

function Snowflake({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" opacity="0.9">
      {[0, 60, 120].map((a) => (
        <path key={a} d={`M${-r} 0 H${r}`} transform={`rotate(${a})`} />
      ))}
    </g>
  );
}

/** Soft snowy drifts and snowflakes in an 80×80 tile covering 2×2 cells. */
function SnowTile() {
  return (
    <>
      <rect width="80" height="80" fill="#E5F2FC" />
      <g fill="#F2F9FF">
        <path d="M-2 26 Q18 8 40 24 Q60 8 82 26 L82 0 H-2 Z" opacity="0.9" />
        <path d="M-2 82 Q22 56 44 70 Q64 52 82 68 L82 82 Z" />
      </g>
      <g fill="#D3E8FA" opacity="0.7">
        <ellipse cx="22" cy="45" rx="13" ry="6" />
        <ellipse cx="63" cy="36" rx="10" ry="5" />
      </g>
      <Snowflake x={16} y={17} r={3.4} />
      <Snowflake x={57} y={21} r={4} />
      <Snowflake x={36} y={55} r={3.6} />
      <Snowflake x={70} y={60} r={3} />
      <circle cx="30" cy="30" r="1.5" fill="#FFFFFF" />
      <circle cx="50" cy="47" r="1.3" fill="#FFFFFF" />
      <circle cx="12" cy="68" r="1.4" fill="#FFFFFF" />
    </>
  );
}

/** The two bow loops as open ribbon: a stroke only, so the inside stays empty. */
const BOW_LOOPS =
  "M20 12.6C17.8 7.4 12 4.8 12 8.8C12 11.8 16.4 13 20 12.6M20 12.6C22.2 7.4 28 4.8 28 8.8C28 11.8 23.6 13 20 12.6";

/** Vivid wrapping paper, with ribbons clipped to the gift itself. */
const GIFT_BOXES = [
  { fill: "#FF597B", light: "#FF8FA7", ribbon: "#FFF08A", dark: "#BD3157" },
  { fill: "#29B8EE", light: "#73DCFF", ribbon: "#FFF1A6", dark: "#1679B5" },
  { fill: "#36CF91", light: "#84E9B7", ribbon: "#FFB4DA", dark: "#16865F" },
  { fill: "#B77AF3", light: "#D9B3FF", ribbon: "#FFF08A", dark: "#7543B8" },
  { fill: "#FF934F", light: "#FFBE82", ribbon: "#D6FFDF", dark: "#C45B29" },
  { fill: "#F05FC8", light: "#FF9BE4", ribbon: "#A8F6FF", dark: "#B23894" },
];

function GiftTile({ variant }: { variant: number }) {
  const id = `gift${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const g = GIFT_BOXES[((variant % GIFT_BOXES.length) + GIFT_BOXES.length) % GIFT_BOXES.length];
  const silhouette = "M9 16H31Q34 16 34 19V32Q34 35 31 35H9Q6 35 6 32V19Q6 16 9 16Z";
  return (
    <>
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={silhouette} />
        </clipPath>
      </defs>
      <ellipse cx="20" cy="36.2" rx="13" ry="2" fill="var(--shadow)" opacity="0.65" />
      <path d={silhouette} fill={g.fill} />
      <g clipPath={`url(#${id}-clip)`}>
        <path d="M7 30.5Q20 28.5 33 30.5V36H7Z" fill={g.dark} opacity="0.15" />
        <g fill={g.ribbon} opacity="0.65">
          <circle cx="11" cy="23.4" r="1.05" />
          <circle cx="29" cy="23.4" r="1.05" />
          <circle cx="11" cy="31.4" r="1.05" />
          <circle cx="29" cy="31.4" r="1.05" />
        </g>
        <rect x="17.5" y="15" width="5" height="21" fill={g.ribbon} />
        <rect x="6" y="25.4" width="28" height="4" fill={g.ribbon} />
      </g>
      <path d={silhouette} fill="none" stroke={g.dark} strokeWidth="1.6" />
      <rect x="4.5" y="14" width="31" height="6.3" rx="2.3" fill={g.fill} stroke={g.dark} strokeWidth="1.6" />
      <path d="M7 15.7H33" stroke={g.light} strokeWidth="1.2" strokeLinecap="round" opacity="0.9" />
      <rect x="17.5" y="14.8" width="5" height="4.7" fill={g.ribbon} />
      {/* The bow and its knot use the same colour as the ribbon on the box. */}
      <g data-gift-bow stroke={g.ribbon} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={BOW_LOOPS} fill="none" />
        <circle cx="20" cy="12.6" r="2" fill={g.ribbon} stroke="none" />
      </g>
    </>
  );
}

/** A thick bank of lawn, sand or snow: one smooth shape however the cells are arranged. */
function Bank({ walls, terrain, cell }: { walls: Cell[]; terrain: "grass" | "sand" | "snow"; cell: number }) {
  const uid = `bank${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const snow = terrain === "snow";
  const edge = snow ? "#A9D2F2" : terrain === "grass" ? "#7DB75A" : "#D6B173";
  const bw = Math.max(3, cell * 0.065);
  const d = outlinePath(walls, cell, cell * 0.03 + bw / 2, Math.max(10, cell * 0.3), Math.max(8, cell * 0.24));
  const width = (Math.max(...walls.map((w) => w.x)) + 1) * cell;
  const height = (Math.max(...walls.map((w) => w.y)) + 1) * cell;
  const around = `M${-cell} ${-cell}H${width + cell}V${height + cell}H${-cell}Z${d}`;
  const span = snow || terrain === "grass" ? 2 : 1;

  return (
    <svg
      className="pointer-events-none absolute left-0 top-0"
      data-terrain={terrain}
      width={width}
      height={height}
      style={{ overflow: "visible", zIndex: 5 }}
    >
      <defs>
        <pattern id={`${uid}p`} width={cell * span} height={cell * span} patternUnits="userSpaceOnUse">
          <g transform={`scale(${cell / 40})`}>
            {snow ? <SnowTile /> : terrain === "grass" ? <LawnTile /> : <SandTile />}
          </g>
        </pattern>
        <clipPath id={`${uid}c`}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={`url(#${uid}p)`} />
      <g clipPath={`url(#${uid}c)`}>
        <path d={around} fillRule="evenodd" fill="#fff" opacity="0.35" transform={`translate(0 ${bw / 2 + 3})`} />
      </g>
      <path d={d} fill="none" stroke={edge} strokeWidth={bw} />
    </svg>
  );
}

/** Individual wrapped presents for the "gift" terrain. */
function GiftWall({ wall, cell }: { wall: Cell; cell: number }) {
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: wall.x * cell, top: wall.y * cell, width: cell, height: cell, padding: cell * 0.03, zIndex: 5 }}
    >
      <svg
        viewBox="0 0 40 40"
        width={cell * 0.94}
        height={cell * 0.94}
        data-terrain="gift"
        style={{ display: "block", overflow: "hidden" }}
      >
        <GiftTile variant={wall.x * 3 + wall.y * 5} />
      </svg>
    </div>
  );
}

interface TerrainProps {
  walls: Cell[];
  terrain: TerrainKind;
  cell: number;
}

/** Impassable cells: yarn balls, merged banks of lawn / sand / snow, or gifts. */
const Terrain = memo(function Terrain({ walls, terrain, cell }: TerrainProps) {
  if (!walls.length) return null;
  if (terrain === "yarn") {
    return (
      <>
        {walls.map((w) => (
          <div
            key={`${w.x},${w.y}`}
            className="pointer-events-none absolute"
            style={{ left: w.x * cell, top: w.y * cell, width: cell, height: cell, padding: cell * 0.04, zIndex: 5 }}
          >
            <YarnBall x={w.x} y={w.y} size={cell * 0.92} />
          </div>
        ))}
      </>
    );
  }
  if (terrain === "gift") {
    return (
      <>
        {walls.map((w) => (
          <GiftWall key={`${w.x},${w.y}`} wall={w} cell={cell} />
        ))}
      </>
    );
  }
  return <Bank walls={walls} terrain={terrain} cell={cell} />;
});

export default Terrain;
