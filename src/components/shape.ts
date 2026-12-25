/**
 * Smooth outlines for shapes made of grid cells (L, plus, snakes, banks…).
 * The whole shape is one path, so both the outer and the inner corners are rounded.
 */

interface P {
  x: number;
  y: number;
}

export interface Corner {
  /** Vertex position in grid units. */
  x: number;
  y: number;
  /** Direction of the edge arriving at the corner and of the one leaving it. */
  in: P;
  out: P;
}

/**
 * Boundary loops of a set of cells, walked with the shape on the right-hand side
 * (clockwise on screen for outer outlines, counter-clockwise around holes).
 * Cells that only touch diagonally stay separate loops.
 */
export function outlineLoops(cells: P[]): Corner[][] {
  const has = new Set(cells.map((c) => `${c.x},${c.y}`));
  const edges = new Set<string>();
  for (const { x, y } of cells) {
    if (!has.has(`${x},${y - 1}`)) edges.add(`${x},${y},1,0`);
    if (!has.has(`${x + 1},${y}`)) edges.add(`${x + 1},${y},0,1`);
    if (!has.has(`${x},${y + 1}`)) edges.add(`${x + 1},${y + 1},-1,0`);
    if (!has.has(`${x - 1},${y}`)) edges.add(`${x},${y + 1},0,-1`);
  }

  const loops: Corner[][] = [];
  for (const start of [...edges]) {
    if (!edges.has(start)) continue;
    const corners: Corner[] = [];
    let current = start;
    for (;;) {
      const [x, y, dx, dy] = current.split(",").map(Number);
      const wx = x + dx;
      const wy = y + dy;
      // right turn first, then straight on, then left
      const next = [
        [-dy, dx],
        [dx, dy],
        [dy, -dx],
      ]
        .map(([nx, ny]) => ({ dx: nx + 0, dy: ny + 0, key: `${wx},${wy},${nx + 0},${ny + 0}` }))
        .find((n) => edges.has(n.key));
      if (!next) break;
      if (next.dx !== dx || next.dy !== dy) {
        corners.push({ x: wx, y: wy, in: { x: dx, y: dy }, out: { x: next.dx, y: next.dy } });
      }
      edges.delete(next.key);
      if (next.key === start) break;
      current = next.key;
    }
    loops.push(corners);
  }
  return loops;
}

/** Positive for an outer (convex) corner, negative for an inner (concave) one. */
export const turnOf = (c: Corner): number => c.in.x * c.out.y - c.in.y * c.out.x;

const num = (v: number) => Math.round(v * 100) / 100;

/**
 * SVG path of the shape in pixels.
 * `inset` pulls the outline inside the cells (negative pushes it outside).
 */
export function outlinePath(cells: P[], cell: number, inset: number, outer: number, inner: number): string {
  return outlineLoops(cells)
    .map((loop) => {
      // offset each vertex along the inward normals of its two edges
      const pts = loop.map((c) => ({
        x: c.x * cell + (-c.in.y - c.out.y) * inset,
        y: c.y * cell + (c.in.x + c.out.x) * inset,
      }));
      const n = pts.length;
      const length = (a: P, b: P) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      const arcs = loop.map((c, i) => {
        const p = pts[i];
        const convex = turnOf(c) > 0;
        const r = Math.max(
          0,
          Math.min(
            convex ? outer : inner,
            length(p, pts[(i + n - 1) % n]) / 2,
            length(p, pts[(i + 1) % n]) / 2
          )
        );
        return {
          from: `${num(p.x - c.in.x * r)} ${num(p.y - c.in.y * r)}`,
          to: `${num(p.x + c.out.x * r)} ${num(p.y + c.out.y * r)}`,
          arc: `A${num(r)} ${num(r)} 0 0 ${convex ? 1 : 0}`,
        };
      });
      let d = `M${arcs[0].to}`;
      for (let i = 1; i <= n; i++) {
        const a = arcs[i % n];
        d += `L${a.from}${a.arc} ${a.to}`;
      }
      return `${d}Z`;
    })
    .join("");
}
