/** Generate small hard-mode overrides without regenerating any of the 110 base boards. */
import { writeFileSync } from "node:fs";
import { LEVELS } from "../src/game/levels.data";
import { cellsOfBox, initState, movePiece, piecesIn } from "../src/game/engine";
import { mulberry32, seedForLevel, shuffle } from "../src/game/prng";
import type { Axis, Block, Cell, LevelDef } from "../src/game/types";
import { DX, DY, pathToRuns, prepare, solve, switchesIn } from "./solver";

type Route = { level: LevelDef; path: number[][] };
const position = (l: LevelDef, k: number) => ({ x: k % l.w, y: Math.floor(k / l.w) });
const key = (l: Pick<LevelDef, "w">, p: Cell) => p.y * l.w + p.x;

function emptyCells(l: Omit<LevelDef, "terrain" | "opt" | "par">) {
  const taken = new Set([...l.walls, ...l.cats, ...l.boxes.flatMap(cellsOfBox), ...(l.hard?.blocks ?? [])]
    .map((p) => key(l, p)));
  return Array.from({ length: l.w * l.h }, (_, i) => i).filter((i) => !taken.has(i));
}

function* combinations(cells: number[], count: number, start = 0): Generator<number[]> {
  if (!count) { yield []; return; }
  for (let i = start; i <= cells.length - count; i++) {
    for (const tail of combinations(cells, count - 1, i + 1)) yield [cells[i], ...tail];
  }
}

// Try original cat positions first. Only move cats that their own box can't reach
// from its rail, keeping every footprint and every fixed obstacle in place.
function routesOnRails(l: LevelDef, index: number): Route {
  const free = emptyCells(l);
  const rng = mulberry32(seedForLevel(index));
  const candidates = l.boxes.flatMap((box, b) => (["x", "y"] as Axis[]).flatMap((axis) => {
    const level = { ...l, boxes: l.boxes.map((v) => v === box ? { ...v, axis } : v) };
    const pre = prepare(level);
    const lane = new Set<number>();
    for (const sign of [-1, 1]) {
      const anchor = { x: box.x, y: box.y };
      for (;;) {
        anchor[axis] += sign;
        if (anchor[axis] < 0 || anchor.x >= l.w || anchor.y >= l.h || !pre.valid[b][key(l, anchor)]) break;
        for (const c of cellsOfBox({ ...anchor, cells: box.cells })) lane.add(key(l, c));
      }
    }
    const misplaced = l.cats.filter((cat) => cat.color === box.color && !lane.has(key(l, cat)));
    const slots = free.filter((k) => lane.has(k));
    if (slots.length < misplaced.length) return [];
    return [...combinations(slots, misplaced.length)].map((places) => ({ level, b, misplaced, places }));
  }));
  const ordered = shuffle(rng, candidates).sort((a, b) => a.misplaced.length - b.misplaced.length);
  let best: Route | undefined;
  let bestScore = -Infinity;
  for (const [attempt, cand] of ordered.entries()) {
    if (attempt >= 120 && best) break;
    const { b, misplaced, places } = cand;
    const cats = l.cats.slice();
    misplaced.forEach((c, j) => { cats[c.id] = { ...c, ...position(l, places[j]) }; });
    const level = { ...cand.level, cats };
    const result = solve(prepare(level), 105000);
    if (result.status !== "solved") continue;
    const { path } = result;
    const railMoves = path.filter(([id]) => id === b).length;
    const score = path.length / l.opt + Math.min(railMoves, 3) * 0.05 - misplaced.length * 0.05;
    if (score > bestScore) { bestScore = score; best = { level, path }; }
    if (!misplaced.length || (path.length >= l.opt * 0.95 && railMoves >= 2)) break;
  }
  if (!best) throw new Error(`No rail found on level ${index + 1}`);
  return best;
}

/** Include the last landing cells of boxes even though they immediately vanish. */
function trace({ level, path }: Route) {
  let state = initState(level);
  const ids = piecesIn(state).map((b) => b.id);
  const frames: { free: Set<number>; occupied: number[] }[] = [];
  const collected: [number, number][] = [];
  let work = 0;
  path.forEach(([b, d], i) => {
    const { s, ev } = movePiece(state, ids[b], { x: DX[d], y: DY[d] });
    if (!ev.moved) throw new Error(`Step ${i} blocked: ${ev.reason}`);
    work += 1 + (i > 0 && path[i - 1][0] !== b ? 0.55 : 0);
    for (const c of ev.collected) collected.push([c.cat.id, work]);
    const landing = ev.movedBox ? cellsOfBox(ev.movedBox) : [s.hard!.blocks.find((v) => v.id === ids[b])!];
    frames.push({ free: new Set(emptyCells(state)), occupied: landing.map((c) => key(level, c)) });
    state = s;
  });
  if (state.status !== "won") throw new Error("Incomplete route");
  return { frames, collected, work };
}

// Work backwards through the solution. At each step either leave the block in
// place or slide it in the free space before that step. This avoids multiplying
// the solver's search space by every possible combination of block positions.
function withBlock(route: Route, index: number): Route | undefined {
  const { level } = route;
  const blocks = level.hard?.blocks ?? [];
  const { frames } = trace(route);
  type Slide = { before: number; dir: number };
  let choices = new Map<number, Slide[]>();
  for (let step = frames.length - 1; step >= 0; step--) {
    const { free, occupied } = frames[step];
    const plans = new Map<number, Slide[]>();
    for (const cell of free) {
      if (occupied.includes(cell)) continue;
      if (step === frames.length - 1) plans.set(cell, []);
      else if (choices.has(cell)) plans.set(cell, choices.get(cell)!);
    }
    const queue = [...plans.keys()];
    for (const next of queue) {
      const tail = plans.get(next)!;
      for (let d = 0; d < 4; d++) {
        const x = next % level.w - DX[d];
        const prev = next - DX[d] - DY[d] * level.w;
        if (x < 0 || x >= level.w || !free.has(prev)) continue;
        if ((plans.get(prev)?.length ?? Infinity) <= tail.length + 1) continue;
        plans.set(prev, [{ before: step, dir: d }, ...tail]);
        queue.push(prev);
      }
    }
    choices = plans;
  }

  const candidates = [...choices].filter(([, slides]) => slides.length).sort((a, b) =>
    b[1].length - a[1].length || a[1][0].before - b[1][0].before);
  if (!candidates.length) return;
  // Prefer a block that can move immediately and cannot be ignored as a static wall.
  const canSlide = (pos: Cell, cell: number) => DX.some((dx, d) => {
    const x = pos.x + dx;
    const k = (pos.y + DY[d]) * level.w + x;
    return x >= 0 && x < level.w && k !== cell && frames[0].free.has(k);
  });
  const open = candidates.filter(([k]) => canSlide(position(level, k), k) && blocks.every((b) => canSlide(b, k)));
  const ordered = open.length ? open : candidates;
  const [cell, slides] = ordered.find(([k]) =>
    solve(prepare({ ...level, hard: undefined, walls: [...level.walls, position(level, k)] }), 105000).status === "unsolvable"
  ) ?? ordered[0];
  const snow = level.terrain === "sand" || (level.terrain !== "snow" && (index + blocks.length) % 2 === 0);
  const block: Block = {
    ...position(level, cell), id: -1 - blocks.length,
    terrain: snow ? "snow" : "sand",
  };
  const path = route.path.slice();
  slides.forEach(({ before, dir }, i) => path.splice(before + i, 0, [level.boxes.length + blocks.length, dir]));
  return { level: { ...level, hard: { blocks: [...blocks, block], limitMs: 0 } }, path };
}

function build(l: LevelDef, i: number) {
  const rail = routesOnRails(l, i);
  let route = withBlock(rail, i);
  if (!route) throw new Error(`No block placement on level ${i + 1}`);
  if (i % 3 === 2) route = withBlock(route, i) ?? route;
  const { level, path } = route;
  const box = level.boxes.find((b) => b.axis)!;
  const cats = level.cats.filter((c) => key(l, c) !== key(l, l.cats[c.id])).map((c) => [c.id, c.x, c.y]);
  const { collected, work } = trace(route);
  const seconds = Math.max(20, Math.ceil((12 + 1.35 * work) / 5) * 5);
  const timers: number[][] = [];
  if (i % 4 !== 1) {
    const first = collected[Math.floor(collected.length / 5)];
    const second = collected[Math.floor(collected.length / 2)];
    const timed = i % 3 !== 0 && collected.length >= 5 && second[1] > first[1] + 4 ? [first, second] : [first];
    for (const [id, when] of timed) timers.push([id, Math.min(seconds - 4, Math.ceil(9 + when * 1.3))]);
  }
  const blocks = level.hard!.blocks.map((b) => [b.x, b.y, b.terrain]);
  console.log(`${i + 1}: ${l.opt} => ${path.length} steps (${switchesIn(path)} switches), ${box.axis}, ${cats.length} cats shifted, ${blocks.length} blocks, ${seconds}s`);
  return { plan: { rail: [box.id, box.axis], cats, blocks, timers, seconds }, solution: pathToRuns(path) };
}

const plans = LEVELS.map((l, i) => {
  try { return build(l, i); }
  catch (e) { console.error(e instanceof Error ? e.message : e); return null; }
});
if (plans.some((p) => !p)) process.exit(1);
const output = plans.map((p) => `  ${JSON.stringify(p!.plan)},`).join("\n");
writeFileSync(new URL("hard-solutions.json", import.meta.url), JSON.stringify(plans.map((p) => p!.solution)));
writeFileSync(new URL("../src/game/hard.data.ts", import.meta.url),
  `// Generated by scripts/build-hard.ts. Only overrides, never solutions.\nimport type { HardPlan } from "./hard";\n\nexport const HARD_PLANS: HardPlan[] = [\n${output}\n];\n`);