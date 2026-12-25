import { cellsOfBox, initState, isStuck, moveBox, useBalloon, useEraser, useRocket } from "../src/game/engine";
import { outlineLoops, outlinePath, turnOf } from "../src/components/shape";
import { LEVELS } from "../src/game/levels.data";
import type { BoxDef, CatDef, Cell, LevelDef } from "../src/game/types";

let passed = 0;
let failed = 0;
function assert(cond: boolean, name: string) {
  if (cond) {
    passed++;
    console.log(`  ok - ${name}`);
  } else {
    failed++;
    console.error(`  FAIL - ${name}`);
  }
}

const rect = (w: number, h: number): Cell[] => {
  const out: Cell[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push({ x, y });
  return out;
};
const box = (id: number, x: number, y: number, cells: Cell[], cap: number, color = 0): BoxDef => ({ id, x, y, cells, cap, color });
const cat = (id: number, x: number, y: number, color = 0): CatDef => ({ id, x, y, color });
const level = (w: number, h: number, boxes: BoxDef[], cats: CatDef[], walls: Cell[] = []): LevelDef => ({
  w, h, terrain: "yarn", walls, boxes, cats, par: 1, opt: 1,
});
const UP = { x: 0, y: -1 };
const RIGHT = { x: 1, y: 0 };
const DOWN = { x: 0, y: 1 };

console.log("movement and collecting");
{
  let s = initState(level(4, 4, [box(0, 0, 3, rect(1, 1), 2)], [cat(0, 0, 1), cat(1, 0, 2)]));
  let r = moveBox(s, 0, UP);
  s = r.s;
  assert(r.ev.moved && r.ev.collected.length === 1 && !r.ev.completed, "collects the first cat");
  r = moveBox(s, 0, UP);
  assert(r.ev.collected.length === 1 && !!r.ev.completed && r.ev.win, "second cat completes the box and wins");
}
{
  const s = initState(level(4, 4, [box(0, 0, 3, rect(2, 1), 1)], [cat(0, 0, 2), cat(1, 1, 2)]));
  const r = moveBox(s, 0, UP);
  assert(!r.ev.moved && r.ev.reason === "overflow", "a move that would exceed the quota is blocked");
}
{
  const lvl = level(4, 4, [box(0, 0, 3, rect(1, 1), 1), box(1, 2, 3, rect(1, 1), 1, 1)], [cat(0, 0, 0), cat(1, 2, 0, 1)], [{ x: 0, y: 2 }]);
  const s = initState(lvl);
  assert(moveBox(s, 0, UP).ev.reason === "wall", "walls block");
  const r1 = moveBox(s, 0, RIGHT);
  assert(r1.ev.moved && moveBox(r1.s, 0, RIGHT).ev.reason === "box", "another box blocks");
  assert(moveBox(s, 0, DOWN).ev.reason === "wall", "the board edge blocks");
}

console.log("colours");
{
  const s = initState(level(4, 4, [box(0, 0, 3, rect(1, 1), 1), box(1, 3, 3, rect(1, 1), 1, 1)], [cat(0, 0, 2, 1), cat(1, 0, 0, 0), cat(2, 3, 0, 1)]));
  const r = moveBox(s, 0, UP);
  assert(!r.ev.moved && r.ev.reason === "color" && r.s === s, "a cat of another colour blocks the box and nothing is collected");
}
{
  // the quota/mixed case: own cat and foreign cat under the same move
  const s = initState(level(4, 4, [box(0, 0, 3, rect(2, 1), 2), box(1, 3, 0, rect(1, 1), 1, 1)], [cat(0, 0, 2, 0), cat(1, 1, 2, 1), cat(2, 3, 3, 1)]));
  assert(moveBox(s, 0, UP).ev.reason === "color", "a mixed group under a wide box blocks the whole move");
}

console.log("shapes");
{
  const L: Cell[] = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }];
  const s = initState(level(5, 5, [box(0, 0, 3, L, 1)], [cat(0, 1, 1)]));
  const r = moveBox(s, 0, UP);
  assert(r.ev.moved && r.ev.collected.length === 0, "L-shape moves as one piece");
  const r2 = moveBox(moveBox(r.s, 0, UP).s, 0, UP);
  assert(r2.ev.collected.length === 1 && r2.ev.win, "any cell of the L collects a cat");
}
{
  const PLUS: Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }];
  const lvl = level(5, 5, [box(0, 0, 2, PLUS, 1)], [cat(0, 4, 0)], [{ x: 1, y: 0 }]);
  assert(cellsOfBox(initState(lvl).boxes[0]).length === 5, "plus has five cells");
  const up1 = moveBox(initState(lvl), 0, UP);
  assert(up1.ev.moved && moveBox(up1.s, 0, UP).ev.reason === "wall", "a plus bumps into a wall with its top cell");
}
{
  // two pieces tied by a rope: not adjacent, move together
  const LINKED: Cell[] = [{ x: 0, y: 0 }, { x: 3, y: 0 }];
  const s = initState(level(6, 4, [box(0, 0, 3, LINKED, 1)], [cat(0, 3, 1)]));
  const r = moveBox(s, 0, UP);
  assert(r.ev.moved && moveBox(r.s, 0, UP).ev.collected.length === 1, "rope-linked pieces move together and either piece collects");
  const walled = initState(level(6, 4, [box(0, 0, 3, LINKED, 1)], [cat(0, 5, 0)], [{ x: 3, y: 2 }]));
  assert(moveBox(walled, 0, UP).ev.reason === "wall", "one piece stopped by a wall stops the whole box");
}

console.log("balloon and eraser");
{
  const lvl = level(5, 5, [box(0, 0, 4, rect(1, 1), 2), box(1, 4, 4, rect(1, 1), 1, 1)], [cat(0, 0, 0), cat(1, 1, 0), cat(2, 4, 0, 1)]);
  const first = useBalloon(initState(lvl), 0);
  assert(first.s.boxes[0].need === 1 && first.s.boxes[1].need === 1, "balloon lowers only the matching quota");
  const second = useBalloon(first.s, 1);
  assert(second.ev.completed?.id === 0 && second.s.boxes.length === 1 && !second.ev.win, "balloon completes a box at zero");
  assert(useBalloon(second.s, 2).ev.win, "last balloon wins");
}
{
  const lvl = level(6, 6, [box(0, 0, 0, rect(2, 2), 2), box(1, 5, 0, rect(1, 1), 1, 1)], [cat(0, 5, 5), cat(1, 4, 4), cat(2, 2, 2, 1)]);
  const r = useEraser(initState(lvl), 0);
  assert(r.ev.collected.length === 2 && r.ev.collected.every((c) => c.cat.color === 0) && r.s.cats.some((c) => c.id === 2), "eraser takes only matching cats");
}

console.log("rocket");
{
  // 1x3, need 3, hit the middle -> the cell takes 1, two 1x1 boxes of 1 remain
  const lvl = level(5, 5, [box(0, 0, 4, rect(3, 1), 3)], [cat(0, 0, 0), cat(1, 1, 0), cat(2, 2, 0)]);
  const r = useRocket(initState(lvl), 0, { x: 1, y: 4 });
  assert(r.s.boxes.length === 2 && r.s.boxes.every((b) => b.cells.length === 1 && b.need === 1), "1x3 hit in the middle leaves two 1x1 boxes");
  assert(r.ev.collected.length === 1 && r.s.cats.length === 2, "the destroyed cell delivers its share of cats");
  const xs = r.s.boxes.map((b) => b.x).sort();
  assert(xs[0] === 0 && xs[1] === 2, "the pieces sit where the outer cells were");
}
{
  // need 4 in 1x3: rounding up gives the hit cell 2 cats; the rest is 1 + 1
  const lvl = level(5, 5, [box(0, 0, 4, rect(3, 1), 4)], [cat(0, 0, 0), cat(1, 1, 0), cat(2, 2, 0), cat(3, 3, 0)]);
  const r = useRocket(initState(lvl), 0, { x: 1, y: 4 });
  assert(r.ev.collected.length === 2 && r.s.boxes.length === 2 && r.s.boxes.every((b) => b.need === 1), "need 4 rounds up: 2 delivered, two 1x1 boxes of 1");
}
{
  const lvl = level(5, 5, [box(0, 0, 4, rect(3, 1), 3)], [cat(0, 0, 0), cat(1, 1, 0), cat(2, 2, 0)]);
  const r = useRocket(initState(lvl), 0, { x: 0, y: 4 });
  assert(r.s.boxes.length === 1 && r.s.boxes[0].cells.length === 2 && r.s.boxes[0].need === 2, "hitting an end cell leaves one domino with the remaining quota");
}
{
  const PLUS: Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }];
  const cats = [0, 1, 2, 3, 4].map((i) => cat(i, i, 0));
  const r = useRocket(initState(level(6, 6, [box(0, 1, 3, PLUS, 5)], cats)), 0, { x: 2, y: 4 });
  assert(r.s.boxes.length === 4 && r.s.boxes.every((b) => b.cells.length === 1 && b.need === 1), "a plus hit in the centre falls into four 1x1 boxes");
}
{
  const r = useRocket(initState(level(4, 4, [box(0, 0, 3, rect(1, 1), 2)], [cat(0, 0, 0), cat(1, 1, 0)])), 0, { x: 0, y: 3 });
  assert(r.ev.win && r.s.boxes.length === 0, "a 1x1 box hit by a rocket is completed");
}
{
  const r = useRocket(initState(level(5, 5, [box(0, 0, 4, rect(3, 1), 1)], [cat(0, 0, 0)])), 0, { x: 1, y: 4 });
  assert(r.ev.win && r.s.boxes.length === 0, "when the cell's share covers everything the pieces vanish");
}
{
  const s = initState(level(5, 5, [box(0, 0, 4, rect(3, 1), 3)], [cat(0, 0, 0)]));
  assert(useRocket(s, 0, { x: 4, y: 0 }).s === s, "a rocket outside the box does nothing");
}
{
  // linked box: hitting one piece cuts the rope
  const LINKED: Cell[] = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 3, y: 0 }];
  const cats = [cat(0, 0, 0), cat(1, 1, 0), cat(2, 2, 0)];
  const r = useRocket(initState(level(6, 6, [box(0, 0, 3, LINKED, 3)], cats)), 0, { x: 0, y: 4 });
  assert(r.s.boxes.length === 2 && r.s.boxes.reduce((a, b) => a + b.need, 0) === 2, "a rope-linked box falls apart into pieces with the quota shared");
}

console.log("stuck detection");
{
  const lvl = level(3, 3, [box(0, 0, 2, rect(2, 1), 1)], [cat(0, 0, 1, 1), cat(1, 1, 1, 1), cat(2, 2, 0, 0)], [{ x: 2, y: 2 }]);
  assert(isStuck(initState(lvl)), "a boxed-in box with foreign cats around is stuck");
}

console.log("outlines");
{
  const count = (cells: Cell[]) => {
    const loops = outlineLoops(cells);
    const corners = loops.flat();
    return { loops: loops.length, outer: corners.filter((c) => turnOf(c) > 0).length, inner: corners.filter((c) => turnOf(c) < 0).length };
  };
  const eq = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
  assert(eq(count([{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]), { loops: 1, outer: 5, inner: 1 }), "an L has five outer corners and one inner");
  assert(eq(count([{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }]), { loops: 1, outer: 8, inner: 4 }), "a plus has four inner corners");
  assert(eq(count([{ x: 0, y: 0 }, { x: 1, y: 1 }]), { loops: 2, outer: 8, inner: 0 }), "diagonal cells stay two separate shapes");
  assert(eq(count(rect(3, 3).filter((c) => c.x !== 1 || c.y !== 1)), { loops: 2, outer: 4, inner: 4 }), "a ring gets an outer and a hole outline");
  const all = LEVELS.flatMap((l) => [l.walls, ...l.boxes.map((b) => b.cells)]).filter((c) => c.length);
  const bad = all.filter((cells) => {
    const d = outlinePath(cells, 40, 3, 10, 8);
    const closed = outlineLoops(cells).every((loop) => loop.length >= 4 && loop.every((c) => turnOf(c) !== 0));
    return !closed || /NaN|undefined/.test(d) || / 0 0 0 0 [01]|A0 0 /.test(d);
  });
  assert(bad.length === 0, `all ${all.length} shapes in the 110 levels outline cleanly with every corner rounded`);
}

console.log(`\nengine: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
