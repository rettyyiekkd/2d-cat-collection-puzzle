/**
 * Offline level generator.
 *
 *   tsx scripts/gen-levels.ts --from 4 --to 110 --worker 0 --workers 2
 *   tsx scripts/gen-levels.ts --only 40        (prints the board)
 *
 * Every level is random, then hill-climbed against an exact solver until its optimal
 * solution is long enough and the boxes really depend on each other.
 */
import fs from "node:fs";
import path from "node:path";
import { Rng, chance, mulberry32, pick, randInt, seedForLevel, shuffle } from "../src/game/prng";
import type { Cell, LevelDef, Terrain } from "../src/game/types";
import { aloneCount, pathToRuns, prepare, solve, switchesIn } from "./solver";

const OUT_DIR = path.join(path.dirname(new URL(import.meta.url).pathname), "out");

/* ---------------------------------------------------------------- shapes */

const ART: Record<string, string[]> = {
  mono: ["#"],
  domino: ["##"],
  i3: ["###"],
  l3: ["#.", "##"],
  o4: ["##", "##"],
  i4: ["####"],
  l4: ["#.", "#.", "##"],
  t4: ["###", ".#."],
  s4: [".##", "##."],
  plus5: [".#.", "###", ".#."],
  p5: ["##", "##", "#."],
  t5: ["###", ".#.", ".#."],
  u5: ["#.#", "###"],
  v5: ["#..", "#..", "###"],
  w5: ["#..", "##.", ".##"],
  z5: ["##.", ".#.", ".##"],
  l5: ["#.", "#.", "#.", "##"],
};

function normalize(cells: Cell[]): Cell[] {
  const mx = Math.min(...cells.map((c) => c.x));
  const my = Math.min(...cells.map((c) => c.y));
  return cells.map((c) => ({ x: c.x - mx, y: c.y - my })).sort((a, b) => a.y - b.y || a.x - b.x);
}

function orientations(art: string[]): Cell[][] {
  const base: Cell[] = [];
  art.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && base.push({ x, y })));
  const seen = new Map<string, Cell[]>();
  for (const flip of [false, true]) {
    let cur = base.map((c) => ({ x: flip ? -c.x : c.x, y: c.y }));
    for (let r = 0; r < 4; r++) {
      cur = normalize(cur.map((c) => ({ x: -c.y, y: c.x })));
      seen.set(cur.map((c) => `${c.x},${c.y}`).join(";"), cur);
    }
  }
  return [...seen.values()];
}

const SHAPES = new Map(Object.entries(ART).map(([name, art]) => [name, orientations(art)]));

function shapeWeights(n: number): [string, number][] {
  if (n < 13)
    return [["mono", 3], ["domino", 4], ["i3", 2], ["l3", 5], ["o4", 1]];
  if (n < 31)
    return [["domino", 2], ["i3", 2], ["l3", 5], ["o4", 2], ["l4", 4], ["t4", 3], ["s4", 2], ["plus5", 3], ["i4", 1]];
  if (n < 61)
    return [["l3", 3], ["l4", 4], ["t4", 3], ["s4", 2], ["plus5", 5], ["p5", 2], ["t5", 2], ["u5", 2], ["o4", 2], ["mono", 1]];
  return [["plus5", 5], ["l4", 4], ["p5", 3], ["t5", 3], ["u5", 3], ["v5", 2], ["w5", 2], ["z5", 2], ["l5", 1], ["t4", 2], ["s4", 2], ["l3", 3], ["mono", 1], ["domino", 1]];
}

function pickShape(n: number, rng: Rng): Cell[] {
  const table = shapeWeights(n);
  let r = rng() * table.reduce((a, [, w]) => a + w, 0);
  let name = table[0][0];
  for (const [nm, w] of table) {
    r -= w;
    if (r <= 0) {
      name = nm;
      break;
    }
  }
  return pick(rng, SHAPES.get(name)!);
}

/** Two pieces tied by a rope: never touching each other, moving as one box. */
function makeLinked(rng: Rng): Cell[] {
  const small = ["mono", "domino", "l3", "i3"];
  for (let tries = 0; tries < 80; tries++) {
    const a = pick(rng, SHAPES.get(pick(rng, small))!);
    const b = pick(rng, SHAPES.get(pick(rng, small))!);
    const ox = randInt(rng, -4, 4);
    const oy = randInt(rng, -4, 4);
    const bs = b.map((c) => ({ x: c.x + ox, y: c.y + oy }));
    let gap = Infinity;
    for (const p of a) for (const q of bs) gap = Math.min(gap, Math.abs(p.x - q.x) + Math.abs(p.y - q.y));
    if (gap < 2 || gap > 3) continue;
    const all = normalize([...a, ...bs]);
    const w = Math.max(...all.map((c) => c.x)) + 1;
    const h = Math.max(...all.map((c) => c.y)) + 1;
    if (w > 5 || h > 5) continue;
    return all;
  }
  return normalize([{ x: 0, y: 0 }, { x: 2, y: 0 }]);
}

/* ---------------------------------------------------------------- genome */

interface BoxG {
  cells: Cell[];
  x: number;
  y: number;
  color: number;
  linked: boolean;
}
interface CatG {
  idx: number;
  color: number;
}
interface Genome {
  w: number;
  h: number;
  terrain: Terrain;
  walls: number[];
  boxes: BoxG[];
  cats: CatG[];
}

interface Params {
  w: number;
  h: number;
  nBoxes: number;
  wallMin: number;
  wallMax: number;
  catMin: number;
  catMax: number;
  maxCats: number;
  target: number;
  needDep: number;
  needSwitches: number;
  stateCap: number;
  iters: number;
  restarts: number;
  linked: boolean;
}

function targetFor(n: number): number {
  if (n <= 12) return Math.round(9 + (n - 4) * 1.25);
  if (n <= 30) return Math.round(19 + (n - 12) * 0.85);
  if (n <= 60) return Math.round(34 + (n - 30) * 0.75);
  return Math.round(56.5 + (n - 60) * 0.65);
}

function terrainFor(n: number): Terrain {
  return (["yarn", "grass", "sand"] as Terrain[])[Math.floor((n - 1) / 3) % 3];
}

function paramsFor(n: number): Params {
  let w = 5;
  let h = n % 2 ? 6 : 7;
  if (n >= 13) {
    w = 6;
    h = 7;
  }
  if (n >= 31) {
    w = n % 2 ? 6 : 7;
    h = n % 2 ? 8 : 7;
  }
  if (n >= 61) {
    w = n % 3 === 0 ? 6 : 7;
    h = 9;
  }
  if (w * h > 63) h = 9;
  let nBoxes = 2;
  if (n >= 10 && n % 3 === 0) nBoxes = 3;
  if (n >= 18) nBoxes = 3;
  if (n >= 45 && n % 2 === 0) nBoxes = 4;
  if (n >= 71) nBoxes = n % 9 === 0 ? 5 : 4;
  if (nBoxes === 5) {
    w = 7;
    h = 9;
  }
  const bank = terrainFor(n) !== "yarn" ? 2 : 0;
  const wallMin = (n < 13 ? 3 : n < 31 ? 4 : nBoxes === 5 ? 5 : 6) + bank;
  const wallMax = wallMin + (n < 31 ? 2 : 3);
  const catMin = n < 13 ? 1 : 2;
  const catMax = n < 13 ? 2 : 3;
  const maxCats = Math.min(nBoxes * catMax, n < 31 ? 8 : 10);
  const linked = (n >= 20 && n % 5 === 0) || (n >= 50 && n % 4 === 1);
  return {
    w,
    h,
    nBoxes,
    wallMin,
    wallMax,
    catMin,
    catMax,
    maxCats,
    target: targetFor(n),
    needDep: n < 13 ? 1 : Math.max(1, Math.ceil(nBoxes * (n < 31 ? 0.5 : 0.6))),
    needSwitches: n < 13 ? 1 : Math.floor(2 + n / 9),
    stateCap: 80000,
    iters: n < 31 ? 700 : 550,
    restarts: 5,
    linked,
  };
}

const absIdx = (g: Genome, b: BoxG): number[] => b.cells.map((c) => (b.y + c.y) * g.w + b.x + c.x);

function usedCells(g: Genome, skipBox = -1, skipCat = -1, skipWall = -1): Set<number> {
  const s = new Set<number>();
  g.walls.forEach((c, i) => i !== skipWall && s.add(c));
  g.boxes.forEach((b, i) => i !== skipBox && absIdx(g, b).forEach((c) => s.add(c)));
  g.cats.forEach((c, i) => i !== skipCat && s.add(c.idx));
  return s;
}

function shapeBounds(cells: Cell[]) {
  return { w: Math.max(...cells.map((c) => c.x)) + 1, h: Math.max(...cells.map((c) => c.y)) + 1 };
}

function fitsAt(g: Genome, cells: Cell[], x: number, y: number, used: Set<number>): boolean {
  for (const c of cells) {
    const cx = x + c.x;
    const cy = y + c.y;
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) return false;
    if (used.has(cy * g.w + cx)) return false;
  }
  return true;
}

function place(g: Genome, cells: Cell[], used: Set<number>, rng: Rng, near?: { x: number; y: number }): { x: number; y: number } | null {
  const { w, h } = shapeBounds(cells);
  if (w > g.w || h > g.h) return null;
  for (let t = 0; t < 70; t++) {
    let x = randInt(rng, 0, g.w - w);
    let y = randInt(rng, 0, g.h - h);
    if (near && t < 35) {
      x = Math.min(g.w - w, Math.max(0, near.x + randInt(rng, -2, 2)));
      y = Math.min(g.h - h, Math.max(0, near.y + randInt(rng, -2, 2)));
    }
    if (fitsAt(g, cells, x, y, used)) return { x, y };
  }
  return null;
}

function freeList(g: Genome, used: Set<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < g.w * g.h; i++) if (!used.has(i)) out.push(i);
  return out;
}

function neighborsOf(g: Genome, idx: number): number[] {
  const x = idx % g.w;
  const y = (idx / g.w) | 0;
  const out: number[] = [];
  if (x > 0) out.push(idx - 1);
  if (x < g.w - 1) out.push(idx + 1);
  if (y > 0) out.push(idx - g.w);
  if (y < g.h - 1) out.push(idx + g.w);
  return out;
}

function wallSpot(g: Genome, used: Set<number>, rng: Rng): number | null {
  const free = freeList(g, used);
  if (!free.length) return null;
  if (g.terrain !== "yarn" && g.walls.length && chance(rng, 0.65)) {
    const near = shuffle(rng, g.walls.flatMap((w) => neighborsOf(g, w))).filter((c) => !used.has(c));
    if (near.length) return near[0];
  }
  return pick(rng, free);
}

function randomGenome(n: number, P: Params, rng: Rng): Genome | null {
  const g: Genome = { w: P.w, h: P.h, terrain: terrainFor(n), walls: [], boxes: [], cats: [] };
  const wallCount = randInt(rng, P.wallMin, P.wallMax);
  let guard = 0;
  while (g.walls.length < wallCount && guard++ < 200) {
    const spot = wallSpot(g, new Set(g.walls), rng);
    if (spot === null) break;
    g.walls.push(spot);
  }
  const colors = shuffle(rng, [0, 1, 2, 3, 4, 5]);
  for (let i = 0; i < P.nBoxes; i++) {
    const linked = P.linked && i === 0;
    const cells = linked ? makeLinked(rng) : pickShape(n, rng);
    const spot = place(g, cells, usedCells(g), rng);
    if (!spot) return null;
    g.boxes.push({ cells, x: spot.x, y: spot.y, color: colors[i], linked });
  }
  for (const b of g.boxes) {
    const k = randInt(rng, P.catMin, P.catMax);
    for (let j = 0; j < k; j++) {
      if (g.cats.length >= P.maxCats) break;
      const free = freeList(g, usedCells(g));
      if (!free.length) return null;
      g.cats.push({ idx: pick(rng, free), color: b.color });
    }
  }
  for (const b of g.boxes) if (!g.cats.some((c) => c.color === b.color)) return null;
  return g;
}

const cloneG = (g: Genome): Genome => ({
  ...g,
  walls: g.walls.slice(),
  boxes: g.boxes.map((b) => ({ ...b })),
  cats: g.cats.map((c) => ({ ...c })),
});

function mutate(src: Genome, n: number, P: Params, rng: Rng): Genome | null {
  const g = cloneG(src);
  const r = rng() * 15;
  if (r < 4.5) {
    const i = randInt(rng, 0, g.cats.length - 1);
    const used = usedCells(g, -1, i);
    let spot: number | null = null;
    if (chance(rng, 0.5)) {
      const opts = neighborsOf(g, g.cats[i].idx).filter((c) => !used.has(c));
      if (opts.length) spot = pick(rng, opts);
    }
    if (spot === null) {
      const free = freeList(g, used);
      if (!free.length) return null;
      spot = pick(rng, free);
    }
    g.cats[i].idx = spot;
  } else if (r < 6.5) {
    if (!g.walls.length) return null;
    const j = randInt(rng, 0, g.walls.length - 1);
    const spot = wallSpot(g, usedCells(g, -1, -1, j), rng);
    if (spot === null) return null;
    g.walls[j] = spot;
  } else if (r < 7.5) {
    if (g.walls.length >= P.wallMax) return null;
    const spot = wallSpot(g, usedCells(g), rng);
    if (spot === null) return null;
    g.walls.push(spot);
  } else if (r < 8.5) {
    if (g.walls.length <= P.wallMin) return null;
    g.walls.splice(randInt(rng, 0, g.walls.length - 1), 1);
  } else if (r < 10.5) {
    const i = randInt(rng, 0, g.boxes.length - 1);
    const spot = place(g, g.boxes[i].cells, usedCells(g, i), rng, g.boxes[i]);
    if (!spot) return null;
    g.boxes[i].x = spot.x;
    g.boxes[i].y = spot.y;
  } else if (r < 12) {
    const i = randInt(rng, 0, g.boxes.length - 1);
    const cells = g.boxes[i].linked ? makeLinked(rng) : pickShape(n, rng);
    const spot = place(g, cells, usedCells(g, i), rng, g.boxes[i]);
    if (!spot) return null;
    Object.assign(g.boxes[i], { cells, x: spot.x, y: spot.y });
  } else if (r < 13) {
    const i = randInt(rng, 0, g.cats.length - 1);
    const j = randInt(rng, 0, g.cats.length - 1);
    if (g.cats[i].color === g.cats[j].color) return null;
    [g.cats[i].color, g.cats[j].color] = [g.cats[j].color, g.cats[i].color];
  } else if (r < 14) {
    const i = randInt(rng, 0, g.cats.length - 1);
    const to = pick(rng, g.boxes).color;
    const from = g.cats[i].color;
    if (to === from) return null;
    const counts = (c: number) => g.cats.filter((k) => k.color === c).length;
    if (counts(from) <= P.catMin || counts(to) >= P.catMax) return null;
    g.cats[i].color = to;
  } else if (chance(rng, 0.5)) {
    if (g.cats.length >= P.maxCats) return null;
    const color = pick(rng, g.boxes).color;
    if (g.cats.filter((c) => c.color === color).length >= P.catMax) return null;
    const free = freeList(g, usedCells(g));
    if (!free.length) return null;
    g.cats.push({ idx: pick(rng, free), color });
  } else {
    const color = pick(rng, g.boxes).color;
    const mine = g.cats.map((c, i) => [c, i] as const).filter(([c]) => c.color === color);
    if (mine.length <= P.catMin) return null;
    g.cats.splice(pick(rng, mine)[1], 1);
  }
  return g;
}

/* ---------------------------------------------------------------- evaluation */

function toLevel(g: Genome): LevelDef {
  const cats = g.cats
    .slice()
    .sort((a, b) => a.idx - b.idx)
    .map((c, i) => ({ id: i, x: c.idx % g.w, y: (c.idx / g.w) | 0, color: c.color }));
  return {
    w: g.w,
    h: g.h,
    terrain: g.terrain,
    walls: g.walls.slice().sort((a, b) => a - b).map((c) => ({ x: c % g.w, y: (c / g.w) | 0 })),
    boxes: g.boxes.map((b, i) => ({
      id: i,
      x: b.x,
      y: b.y,
      cells: b.cells,
      cap: g.cats.filter((c) => c.color === b.color).length,
      color: b.color,
    })),
    cats,
    par: 0,
    opt: 0,
  };
}

interface Evaluation {
  opt: number;
  dep: number;
  switches: number;
  path: number[][];
  states: number;
  score: number;
}

export const why = { unsolvable: 0, cap: 0, placement: 0, solved: 0 };
function evaluate(g: Genome, cap: number): Evaluation | null {
  const level = toLevel(g);
  const pre = prepare(level);
  const res = solve(pre, cap);
  if (res.status !== "solved") {
    why[res.status]++;
    return null;
  }
  why.solved++;
  const dep = g.boxes.length - aloneCount(pre);
  return {
    opt: res.path.length,
    dep,
    switches: switchesIn(res.path),
    path: res.path,
    states: res.states,
    score: res.path.length + 6 * dep + switchesIn(res.path),
  };
}

const done = (e: Evaluation, P: Params) =>
  e.opt >= P.target && e.dep >= P.needDep && e.switches >= P.needSwitches;

export function ascii(level: LevelDef): string {
  const rows: string[][] = Array.from({ length: level.h }, () => Array(level.w).fill("."));
  level.walls.forEach((c) => (rows[c.y][c.x] = "#"));
  level.boxes.forEach((b) =>
    b.cells.forEach((c) => (rows[b.y + c.y][b.x + c.x] = String.fromCharCode(65 + b.id)))
  );
  level.cats.forEach((c) => {
    const owner = level.boxes.find((b) => b.color === c.color)!;
    rows[c.y][c.x] = String.fromCharCode(97 + owner.id);
  });
  return rows.map((r) => r.join(" ")).join("\n");
}

/* ---------------------------------------------------------------- level assembly */

function finish(n: number, g: Genome, ev: Evaluation, rng: Rng, meta: object) {
  const level = toLevel(g);
  level.opt = ev.opt;
  level.par = ev.opt + Math.ceil(ev.opt * 0.2);
  return { n, level, solution: pathToRuns(ev.path), stats: { ...meta, opt: ev.opt, dep: ev.dep, switches: ev.switches, states: ev.states } };
}

function generate(n: number) {
  const P = paramsFor(n);
  const rng = mulberry32(seedForLevel(n + 1000));
  const t0 = Date.now();
  let best: { g: Genome; ev: Evaluation } | null = null;
  let iterations = 0;
  let satisfied = false;
  for (let restart = 0; restart < P.restarts && !satisfied; restart++) {
    let cur: { g: Genome; ev: Evaluation } | null = null;
    for (let attempt = 0; attempt < 500 && !cur; attempt++) {
      const g = randomGenome(n, P, rng);
      if (!g) {
        why.placement++;
        continue;
      }
      const ev = evaluate(g, P.stateCap);
      if (ev) cur = { g, ev };
    }
    if (!cur) continue;
    for (let it = 0; it < P.iters && !done(cur.ev, P); it++) {
      iterations++;
      const m = mutate(cur.g, n, P, rng);
      if (!m) continue;
      const ev = evaluate(m, P.stateCap);
      if (ev && ev.score >= cur.ev.score) cur = { g: m, ev };
    }
    if (!best || cur.ev.score > best.ev.score) best = cur;
    satisfied = done(cur.ev, P);
  }
  if (!best) throw new Error(`level ${n}: no solvable layout found ${JSON.stringify(why)}`);
  return finish(n, best.g, best.ev, rng, { target: P.target, satisfied, iterations, ms: Date.now() - t0, boxes: P.nBoxes });
}

/* ---------------------------------------------------------------- handcrafted intro levels */

function intro(n: number) {
  const box = (id: number, x: number, y: number, cells: Cell[], cap: number, color: number) => ({ id, x, y, cells, cap, color });
  const cat = (id: number, x: number, y: number, color: number) => ({ id, x, y, color });
  const defs: Record<number, LevelDef> = {
    1: {
      w: 4, h: 5, terrain: "yarn", walls: [],
      boxes: [box(0, 1, 3, [{ x: 0, y: 0 }, { x: 1, y: 0 }], 2, 0)],
      cats: [cat(0, 1, 1, 0), cat(1, 2, 1, 0)],
      par: 0, opt: 0,
    },
    2: {
      w: 4, h: 5, terrain: "yarn", walls: [],
      boxes: [box(0, 0, 4, [{ x: 0, y: 0 }], 1, 0), box(1, 3, 4, [{ x: 0, y: 0 }], 1, 1)],
      cats: [cat(0, 0, 0, 0), cat(1, 0, 3, 1)],
      par: 0, opt: 0,
    },
    3: {
      w: 5, h: 6, terrain: "yarn", walls: [{ x: 1, y: 2 }],
      boxes: [box(0, 0, 3, [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }], 2, 2)],
      cats: [cat(0, 1, 0, 2), cat(1, 4, 5, 2)],
      par: 0, opt: 0,
    },
  };
  const level = defs[n];
  const pre = prepare(level);
  const res = solve(pre, 100000);
  if (res.status !== "solved") throw new Error(`intro level ${n} is not solvable`);
  level.opt = res.path.length;
  level.par = level.opt + Math.ceil(level.opt * 0.2);
  return { n, level, solution: pathToRuns(res.path), stats: { opt: level.opt, handcrafted: true } };
}

/* ---------------------------------------------------------------- cli */

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

const only = arg("only", 0);
const from = only || arg("from", 1);
const to = only || arg("to", 110);
const worker = arg("worker", 0);
const workers = arg("workers", 1);
fs.mkdirSync(OUT_DIR, { recursive: true });
for (let n = from; n <= to; n++) {
  if (!only && n % workers !== worker) continue;
  const result = n <= 3 ? intro(n) : generate(n);
  fs.writeFileSync(path.join(OUT_DIR, `level-${String(n).padStart(3, "0")}.json`), JSON.stringify(result));
  const s = result.stats as Record<string, unknown>;
  console.log(`level ${n}: ${JSON.stringify(s)}`);
  if (only) console.log(ascii(result.level));
}
