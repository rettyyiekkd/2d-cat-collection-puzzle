import { memo, useId } from "react";
import { MoveHorizontal, MoveVertical } from "lucide-react";
import { GBox } from "../game/types";
import { boundsOf, connectedGroups } from "../game/engine";
import { FAMILIES, familyFor } from "../game/palette";
import { CatFace } from "./Cat";
import { outlinePath } from "./shape";

export interface BoxPalette {
  base: string;
  dark: string;
  light: string;
  tape: string;
}

export const BOX_PALETTES: BoxPalette[] = FAMILIES.map((family) => family.box);

interface BoxViewProps {
  box: GBox;
  cell: number;
  /** "selected" = the box you are moving, "target" = can be picked for a power-up. */
  outline?: "selected" | "target";
}

type P = { x: number; y: number };

/** The cell of a group that sits closest to the group's centre. */
function centralCell(group: P[]): P {
  const cx = group.reduce((a, c) => a + c.x, 0) / group.length;
  const cy = group.reduce((a, c) => a + c.y, 0) / group.length;
  return group.reduce((best, c) =>
    Math.hypot(c.x - cx, c.y - cy) < Math.hypot(best.x - cx, best.y - cy) ? c : best
  );
}

/**
 * A cardboard box of any shape: a plus, an L, a snake, or several pieces tied by a rope.
 * The body is a single outline with rounded outer and inner corners.
 */
const BoxView = memo(function BoxView({ box, cell, outline }: BoxViewProps) {
  const clipId = `box${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const pal = familyFor(box.color).box;
  const bd = boundsOf(box);
  const pad = Math.max(2, cell * 0.05);
  const bw = Math.max(2, cell * 0.035);
  const radius = Math.max(8, cell * 0.2);
  const ring = Math.max(3, cell * 0.06);
  const width = bd.w * cell;
  const height = bd.h * cell;

  const body = outlinePath(box.cells, cell, pad + bw / 2, radius, radius * 0.8);
  // everything except the body — used to paint the light top lip and the shaded bottom lip
  const around = `M${-cell} ${-cell}H${width + cell}V${height + cell}H${-cell}Z${body}`;

  const groups = connectedGroups(box.cells).sort((a, b) => b.length - a.length);
  const centers = groups.map(centralCell);
  const label = centers[0];
  const AxisMark = box.axis === "x" ? MoveHorizontal : MoveVertical;
  const ropePoints = groups.length > 1 ? centers.slice().sort((a, b) => a.x - b.x || a.y - b.y) : [];
  const pt = (c: P) => ({ x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell });
  const occupied = new Set(box.cells.map((c) => `${c.x},${c.y}`));

  return (
    <div
      className="relative h-full w-full"
      style={{
        filter:
          outline === "selected"
            ? "drop-shadow(0 6px 10px var(--shadow))"
            : "drop-shadow(0 3px 4px var(--shadow))",
        transition: "filter 0.15s ease",
        animation: "box-pop 0.34s cubic-bezier(0.34, 1.56, 0.64, 1) both",
      }}
    >
      {ropePoints.length > 1 && (
        <svg
          className="absolute left-0 top-0"
          width={width}
          height={height}
          style={{ overflow: "visible", zIndex: 1 }}
        >
          <polyline
            points={ropePoints.map((c) => `${pt(c).x},${pt(c).y}`).join(" ")}
            fill="none"
            stroke="#A9713F"
            strokeWidth={Math.max(3, cell * 0.07)}
            strokeDasharray={`${cell * 0.14} ${cell * 0.1}`}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {ropePoints.slice(1).map((c, i) => {
            const a = pt(ropePoints[i]);
            const b = pt(c);
            return <circle key={i} cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} r={cell * 0.1} fill="#A9713F" />;
          })}
        </svg>
      )}

      <svg
        className="absolute left-0 top-0"
        width={width}
        height={height}
        style={{ overflow: "visible", zIndex: 2 }}
      >
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
        <path d={body} fill={pal.base} />
        <g clipPath={`url(#${clipId})`} fillRule="evenodd">
          <path d={around} fill="#fff" opacity="0.35" transform={`translate(0 ${cell * 0.08 + bw / 2})`} />
          <path d={around} fill="#000" opacity="0.09" transform={`translate(0 ${-(cell * 0.06 + bw / 2)})`} />
        </g>
        <path d={body} fill="none" stroke={pal.dark} strokeWidth={bw} />
      </svg>

      {/* lid flaps on every free top edge */}
      {box.cells
        .filter((c) => !occupied.has(`${c.x},${c.y - 1}`))
        .map((c) => (
          <div
            key={`f${c.x},${c.y}`}
            className="absolute"
            style={{
              left: c.x * cell + cell * 0.2,
              width: cell * 0.6,
              top: c.y * cell + pad - cell * 0.06,
              height: Math.max(4, cell * 0.09),
              borderRadius: `${radius}px ${radius}px 0 0`,
              background: pal.light,
              border: `${bw}px solid ${pal.dark}`,
              borderBottom: "none",
              zIndex: 2,
            }}
          />
        ))}

      {/* packing tape under the label */}
      <div
        className="absolute"
        style={{
          left: (label.x + 0.5) * cell - cell * 0.07,
          top: label.y * cell + pad + bw,
          width: cell * 0.14,
          height: cell - (pad + bw) * 2,
          borderRadius: cell * 0.04,
          background: pal.tape,
          opacity: 0.55,
          zIndex: 3,
        }}
      />

      {/* which cats belong here + how many are still missing */}
      <div
        className="absolute"
        style={{
          left: (label.x + 0.5) * cell,
          top: (label.y + 0.5) * cell,
          transform: "translate(-50%, -50%)",
          zIndex: 6,
        }}
      >
        <div
          key={box.need}
          className="flex items-center justify-center font-extrabold"
          style={{
            gap: Math.max(1, cell * 0.015),
            width: cell * 0.68,
            height: cell * 0.43,
            borderRadius: cell * 0.22,
            background: "var(--badge)",
            border: `${Math.max(2, cell * 0.03)}px solid ${pal.dark}`,
            color: "var(--ink)",
            fontSize: cell * 0.25,
            animation: "badge-pulse 0.3s ease",
            boxShadow: "0 2px 4px var(--shadow)",
          }}
        >
          {box.axis
            ? <AxisMark size={cell * 0.33} strokeWidth={3} aria-hidden="true" />
            : <CatFace color={box.color} size={cell * 0.28} />}
          <span>{box.need}</span>
        </div>
      </div>

      {outline && (
        <svg
          className={`pointer-events-none absolute left-0 top-0 ${outline === "selected" ? "ring-glow" : "animate-pulse"}`}
          width={width}
          height={height}
          style={{ overflow: "visible", zIndex: 7 }}
        >
          <path
            d={outlinePath(box.cells, cell, pad - ring, radius + ring, Math.max(2, radius * 0.8 - ring))}
            fill="none"
            stroke={outline === "selected" ? "rgba(255,143,163,0.95)" : "#5FB0EA"}
            strokeWidth={Math.max(2.5, cell * 0.045)}
            strokeDasharray={`${cell * 0.13} ${cell * 0.09}`}
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
});

export default BoxView;
