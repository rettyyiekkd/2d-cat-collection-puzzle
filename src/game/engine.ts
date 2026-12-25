import {
  Block,
  Cell,
  DIRS,
  Dir,
  GBox,
  GCat,
  GameState,
  LevelDef,
  MoveEvents,
  PowerEvents,
} from "./types";

const key = (x: number, y: number) => `${x},${y}`;

type CellsHolder = { x: number; y: number; cells: Cell[] };

/** Absolute cells of a box. */
export function cellsOfBox(b: CellsHolder): Cell[] {
  return b.cells.map((c) => ({ x: b.x + c.x, y: b.y + c.y }));
}

/** Absolute bounding box of a box. */
export function boundsOf(b: CellsHolder) {
  let maxX = 0;
  let maxY = 0;
  for (const c of b.cells) {
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  return { x: b.x, y: b.y, w: maxX + 1, h: maxY + 1 };
}

export function boxCenter(b: CellsHolder) {
  const cells = cellsOfBox(b);
  let sx = 0;
  let sy = 0;
  for (const c of cells) {
    sx += c.x;
    sy += c.y;
  }
  return { x: sx / cells.length, y: sy / cells.length };
}

/** 4-connected groups of cells. */
export function connectedGroups(cells: Cell[]): Cell[][] {
  const left = new Map(cells.map((c) => [key(c.x, c.y), c]));
  const groups: Cell[][] = [];
  for (const start of cells) {
    if (!left.has(key(start.x, start.y))) continue;
    const group: Cell[] = [];
    const stack = [start];
    left.delete(key(start.x, start.y));
    while (stack.length) {
      const c = stack.pop()!;
      group.push(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(c.x + dx, c.y + dy);
        const n = left.get(k);
        if (n) {
          left.delete(k);
          stack.push(n);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

/** Turn absolute cells into an anchored, normalised box shape. */
export function anchorCells(abs: Cell[]): { x: number; y: number; cells: Cell[] } {
  const x = Math.min(...abs.map((c) => c.x));
  const y = Math.min(...abs.map((c) => c.y));
  return {
    x,
    y,
    cells: abs
      .map((c) => ({ x: c.x - x, y: c.y - y }))
      .sort((a, b) => a.y - b.y || a.x - b.x),
  };
}

export function initState(level: LevelDef): GameState {
  return {
    w: level.w,
    h: level.h,
    walls: level.walls.map((c) => ({ ...c })),
    boxes: level.boxes.map((b) => ({
      ...b,
      cells: b.cells.map((c) => ({ ...c })),
      need: b.cap,
    })),
    cats: level.cats.map((c) => ({ ...c })),
    hard: level.hard && { ...level.hard, blocks: level.hard.blocks.map((block) => ({ ...block })) },
    moves: 0,
    selectedId: level.boxes.length ? level.boxes[0].id : null,
    status: "playing",
  };
}

function wallSet(s: GameState): Set<string> {
  return new Set(s.walls.map((c) => key(c.x, c.y)));
}

function occupiedByBoxes(s: GameState, excludeId: number | null): Set<string> {
  const set = new Set<string>();
  for (const b of s.boxes) {
    if (b.id === excludeId) continue;
    for (const c of cellsOfBox(b)) set.add(key(c.x, c.y));
  }
  return set;
}

export interface FitCheck {
  ok: boolean;
  reason?: "wall" | "box" | "block";
}

export function shapeFits(s: GameState, cells: Cell[], excludeId: number | null): FitCheck {
  const walls = wallSet(s);
  const boxes = occupiedByBoxes(s, excludeId);
  for (const c of cells) {
    if (c.x < 0 || c.y < 0 || c.x >= s.w || c.y >= s.h) return { ok: false, reason: "wall" };
    const k = key(c.x, c.y);
    if (walls.has(k)) return { ok: false, reason: "wall" };
    if (boxes.has(k)) return { ok: false, reason: "box" };
    if (s.hard?.blocks.some((b) => b.id !== excludeId && b.x === c.x && b.y === c.y)) {
      return { ok: false, reason: "block" };
    }
  }
  return { ok: true };
}

function catsInCells(s: GameState, cells: Cell[]): GCat[] {
  const set = new Set(cells.map((c) => key(c.x, c.y)));
  return s.cats.filter((c) => set.has(key(c.x, c.y)));
}

const emptyEvents = (over: Partial<MoveEvents>): MoveEvents => ({
  moved: false,
  collected: [],
  completed: null,
  win: false,
  movedBox: null,
  ...over,
});

function boxStep(s: GameState, box: GBox, dir: Dir): GCat[] | NonNullable<MoveEvents["reason"]> {
  if ((box.axis === "x" && dir.y !== 0) || (box.axis === "y" && dir.x !== 0)) return "axis";
  const cells = cellsOfBox({ x: box.x + dir.x, y: box.y + dir.y, cells: box.cells });
  const fit = shapeFits(s, cells, box.id);
  if (fit.reason) return fit.reason;
  const under = catsInCells(s, cells);
  if (under.some((cat) => cat.color !== box.color)) return "color";
  return under.length > box.need ? "overflow" : under;
}

function blockStep(s: GameState, block: Block, dir: Dir) {
  const target = { ...block, x: block.x + dir.x, y: block.y + dir.y };
  if (!shapeFits(s, [target], block.id).ok || catsInCells(s, [target]).length) return null;
  return target;
}

/** Blocks slide independently. They cannot carry cats or be targeted as boxes. */
export function movePiece(state: GameState, id: number, dir: Dir): { s: GameState; ev: MoveEvents } {
  if (id >= 0) return moveBox(state, id, dir);
  const { hard } = state;
  const block = hard?.blocks.find((b) => b.id === id);
  if (!hard || !block || state.status !== "playing") return { s: state, ev: emptyEvents({}) };
  const to = blockStep(state, block, dir);
  if (!to) return { s: state, ev: emptyEvents({ reason: "block" }) };
  const blocks = hard.blocks.map((b) => b.id === id ? to : b);
  return { s: { ...state, hard: { ...hard, blocks } }, ev: emptyEvents({ moved: true }) };
}

function copyBox(b: GBox): GBox {
  return { ...b, cells: b.cells.map((c) => ({ ...c })) };
}

export function moveBox(
  state: GameState,
  boxId: number,
  dir: Dir
): { s: GameState; ev: MoveEvents } {
  const box0 = state.boxes.find((b) => b.id === boxId);
  if (!box0 || state.status !== "playing") return { s: state, ev: emptyEvents({}) };

  const under = boxStep(state, box0, dir);
  if (typeof under === "string") {
    return { s: state, ev: emptyEvents({ reason: under, movedBox: box0 }) };
  }

  const s: GameState = {
    ...state,
    boxes: state.boxes.map(copyBox),
    cats: state.cats.map((c) => ({ ...c })),
  };
  const box = s.boxes.find((b) => b.id === boxId)!;
  box.x += dir.x;
  box.y += dir.y;
  if (!s.hard) s.moves += 1;

  const collected: MoveEvents["collected"] = [];
  if (under.length) {
    const center = boxCenter(box);
    for (const c of under) collected.push({ cat: { ...c }, to: center });
    const ids = new Set(under.map((c) => c.id));
    s.cats = s.cats.filter((c) => !ids.has(c.id));
    box.need -= under.length;
  }

  let completed: GBox | null = null;
  if (box.need === 0) {
    completed = copyBox(box);
    s.boxes = s.boxes.filter((b) => b.id !== box.id);
    if (s.selectedId === box.id) s.selectedId = s.boxes.length ? s.boxes[0].id : null;
  }

  const win = s.cats.length === 0;
  if (win) s.status = "won";

  return {
    s,
    ev: { moved: true, collected, completed, win, movedBox: copyBox(box) },
  };
}

/** Selection, movement and deadlock checks include the same pieces. */
export function piecesIn(s: GameState): (GBox | Block)[] {
  return s.hard ? [...s.boxes, ...s.hard.blocks] : s.boxes;
}

export function anyMovesExist(s: GameState): boolean {
  if (s.status !== "playing") return true;
  const dirs = Object.values(DIRS);
  return piecesIn(s).some((piece) => dirs.some((d) =>
    "cells" in piece ? Array.isArray(boxStep(s, piece, d)) : !!blockStep(s, piece, d)
  ));
}

export function isStuck(s: GameState): boolean {
  return s.status === "playing" && s.cats.length > 0 && !anyMovesExist(s);
}

/* ---------------- power-ups ---------------- */

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Cats of the box colour, nearest to `from` first. */
function nearestCats(s: GameState, color: number, from: { x: number; y: number }, count: number): GCat[] {
  return s.cats
    .filter((cat) => cat.color === color)
    .sort((a, b) => dist(a, from) - dist(b, from) || a.id - b.id)
    .slice(0, Math.max(0, count));
}

function collectCats(
  s: GameState,
  box: GBox,
  cats: GCat[],
  to: { x: number; y: number },
  ev: PowerEvents
): void {
  if (!cats.length) return;
  for (const c of cats) ev.collected.push({ cat: { ...c }, to });
  const ids = new Set(cats.map((c) => c.id));
  s.cats = s.cats.filter((c) => !ids.has(c.id));
  box.need = Math.max(0, box.need - cats.length);
}

const emptyPower = (): PowerEvents => ({
  collected: [],
  completed: null,
  win: false,
  balloonCat: null,
  rocket: null,
});

function cloneForPower(state: GameState): GameState {
  return {
    ...state,
    boxes: state.boxes.map(copyBox),
    cats: state.cats.map((c) => ({ ...c })),
  };
}

function finishBoxIfDone(s: GameState, box: GBox, ev: PowerEvents): void {
  if (box.need === 0) {
    ev.completed = copyBox(box);
    s.boxes = s.boxes.filter((b) => b.id !== box.id);
    if (s.selectedId === box.id) s.selectedId = s.boxes.length ? s.boxes[0].id : null;
  }
  if (s.cats.length === 0) {
    s.status = "won";
    ev.win = true;
  }
}

/** Balloon: carries one cat away and lowers the quota of a box of the same colour. */
export function useBalloon(state: GameState, catId: number): { s: GameState; ev: PowerEvents } {
  const ev = emptyPower();
  if (state.status !== "playing") return { s: state, ev };
  const s = cloneForPower(state);
  const cat = s.cats.find((c) => c.id === catId);
  if (!cat || cat.deadlineMs != null) return { s: state, ev };
  ev.balloonCat = { ...cat };
  s.cats = s.cats.filter((c) => c.id !== catId);
  const box = s.boxes
    .filter((b) => b.color === cat.color && b.need > 0)
    .sort((a, b) => b.need - a.need)[0];
  if (box) {
    box.need -= 1;
    finishBoxIfDone(s, box, ev);
  } else if (s.cats.length === 0) {
    s.status = "won";
    ev.win = true;
  }
  return { s, ev };
}

/** Eraser: instantly collects as many matching cats as the box still needs. */
export function useEraser(state: GameState, boxId: number): { s: GameState; ev: PowerEvents } {
  const ev = emptyPower();
  if (state.status !== "playing") return { s: state, ev };
  const s = cloneForPower(state);
  const box = s.boxes.find((b) => b.id === boxId);
  if (!box) return { s: state, ev };
  const center = boxCenter(box);
  const take = nearestCats(s, box.color, center, box.need);
  if (!take.length) return { s: state, ev };
  collectCats(s, box, take, center, ev);
  finishBoxIfDone(s, box, ev);
  return { s, ev };
}

/**
 * Rocket: destroys the chosen cell of a box.
 *  - the cell takes its share of the quota (rounded up) and those cats are delivered;
 *  - what remains of the box falls apart into connected pieces (a 1x3 hit in the middle
 *    leaves two 1x1 boxes) and the rest of the quota is shared between them, rounding up
 *    for the bigger pieces first. A piece that gets nothing is complete and vanishes.
 */
export function useRocket(
  state: GameState,
  boxId: number,
  pivot: Cell
): { s: GameState; ev: PowerEvents } {
  const ev = emptyPower();
  if (state.status !== "playing") return { s: state, ev };
  const box0 = state.boxes.find((b) => b.id === boxId);
  if (!box0) return { s: state, ev };
  const abs = cellsOfBox(box0);
  if (!abs.some((c) => c.x === pivot.x && c.y === pivot.y)) return { s: state, ev };

  const s = cloneForPower(state);
  const box = s.boxes.find((b) => b.id === boxId)!;
  const original = copyBox(box);

  const share = Math.min(box.need, Math.ceil(box.need / abs.length));
  const delivered = nearestCats(s, box.color, pivot, share);
  collectCats(s, box, delivered, { x: pivot.x, y: pivot.y }, ev);

  const remaining = abs.filter((c) => !(c.x === pivot.x && c.y === pivot.y));
  const groups = connectedGroups(remaining).sort((a, b) => b.length - a.length);
  let restNeed = box.need;
  let cellsLeft = remaining.length;
  let nextId = Math.max(0, ...s.boxes.map((b) => b.id)) + 1;
  const fragments: GBox[] = [];
  const vanished: GBox[] = [];
  groups.forEach((group, index) => {
    const take = cellsLeft > 0 ? Math.ceil((restNeed * group.length) / cellsLeft) : 0;
    restNeed -= take;
    cellsLeft -= group.length;
    const shape = anchorCells(group);
    const piece: GBox = {
      id: index === 0 ? box.id : nextId++,
      x: shape.x,
      y: shape.y,
      cells: shape.cells,
      need: take,
      cap: box.cap,
      color: box.color,
      axis: box.axis,
    };
    (take > 0 ? fragments : vanished).push(piece);
  });

  const position = s.boxes.findIndex((b) => b.id === box.id);
  s.boxes.splice(position, 1, ...fragments);
  if (s.selectedId === box.id) {
    s.selectedId = fragments.length ? fragments[0].id : s.boxes.length ? s.boxes[0].id : null;
  }
  if (!fragments.length) ev.completed = original;
  ev.rocket = { box: original, cell: { x: pivot.x, y: pivot.y }, fragments: fragments.map(copyBox), vanished };
  if (s.cats.length === 0) {
    s.status = "won";
    ev.win = true;
  }
  return { s, ev };
}

export function cloneState(s: GameState): GameState {
  return JSON.parse(JSON.stringify(s)) as GameState;
}
