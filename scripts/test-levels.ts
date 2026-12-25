/** Verifies the shipped levels: structure, colours, solutions replayed through the real engine, exact optimum. */
import fs from "node:fs";
import path from "node:path";
import { LEVELS } from "../src/game/levels.data";
import { cellsOfBox, connectedGroups, initState, isStuck, moveBox } from "../src/game/engine";
import type { Dir, LevelDef } from "../src/game/types";
import { aloneCount, prepare, solve } from "./solver";

const here = path.dirname(new URL(import.meta.url).pathname);
const solutions: [number, string][][] = JSON.parse(fs.readFileSync(path.join(here, "solutions.json"), "utf8"));
const DIRS: Record<string, Dir> = { U: { x: 0, y: -1 }, D: { x: 0, y: 1 }, L: { x: -1, y: 0 }, R: { x: 1, y: 0 } };

let errors = 0;
const fail = (n: number, msg: string) => {
  errors++;
  console.error(`level ${n}: ${msg}`);
};

if (LEVELS.length !== 110) fail(0, `expected 110 levels, got ${LEVELS.length}`);

const stat = { plus: 0, big: 0, ell: 0, linked: 0, boxes: 0, cats: 0, dep: 0 };
const terr: Record<string, number> = {};
const opts: number[] = [];

LEVELS.forEach((lvl: LevelDef, i) => {
  const n = i + 1;
  terr[lvl.terrain] = (terr[lvl.terrain] ?? 0) + 1;
  const taken = new Map<string, string>();
  const claim = (x: number, y: number, what: string) => {
    if (x < 0 || y < 0 || x >= lvl.w || y >= lvl.h) return fail(n, `${what} out of bounds at ${x},${y}`);
    const k = `${x},${y}`;
    if (taken.has(k)) return fail(n, `${what} overlaps ${taken.get(k)} at ${k}`);
    taken.set(k, what);
  };
  lvl.walls.forEach((w) => claim(w.x, w.y, "wall"));
  lvl.boxes.forEach((b) => {
    if (Math.min(...b.cells.map((c) => c.x)) !== 0 || Math.min(...b.cells.map((c) => c.y)) !== 0) fail(n, `box ${b.id} not normalised`);
    cellsOfBox({ x: b.x, y: b.y, cells: b.cells }).forEach((c) => claim(c.x, c.y, `box${b.id}`));
  });
  lvl.cats.forEach((c) => claim(c.x, c.y, `cat${c.id}`));

  const colors = lvl.boxes.map((b) => b.color);
  if (new Set(colors).size !== colors.length) fail(n, "two boxes share a colour");
  for (const b of lvl.boxes) {
    const mine = lvl.cats.filter((c) => c.color === b.color).length;
    if (mine !== b.cap || mine < 1) fail(n, `box ${b.id} wants ${b.cap} cats but there are ${mine}`);
  }
  if (lvl.cats.some((c) => !colors.includes(c.color))) fail(n, "a cat has no box");
  if (isStuck(initState(lvl))) fail(n, "stuck from the start");

  // replay the stored solution through the real engine
  let s = initState(lvl);
  let moves = 0;
  for (const [boxId, run] of solutions[i]) {
    for (const ch of run) {
      if (!s.boxes.some((b) => b.id === boxId)) {
        fail(n, `solution moves box ${boxId} after it vanished`);
        break;
      }
      const r = moveBox(s, boxId, DIRS[ch]);
      if (!r.ev.moved) {
        fail(n, `solution blocked (${r.ev.reason}) at move ${moves + 1}`);
        break;
      }
      s = r.s;
      moves++;
    }
  }
  if (s.status !== "won") fail(n, "stored solution does not win");
  if (moves !== lvl.opt) fail(n, `stored solution has ${moves} moves, opt says ${lvl.opt}`);
  if (lvl.par !== lvl.opt + Math.ceil(lvl.opt * 0.2)) fail(n, "par does not follow opt");

  // independent exact check
  const pre = prepare(lvl);
  const res = solve(pre, 400000);
  if (res.status !== "solved" || res.path.length !== lvl.opt) fail(n, `solver says ${res.status}/${res.path.length}, expected ${lvl.opt}`);
  if (n >= 4 && aloneCount(pre) === lvl.boxes.length) fail(n, "every box can finish alone: no interdependence");
  if (n >= 4) stat.dep += lvl.boxes.length - aloneCount(pre);

  opts.push(lvl.opt);
  stat.boxes += lvl.boxes.length;
  stat.cats += lvl.cats.length;
  for (const b of lvl.boxes) {
    if (b.cells.length >= 4) stat.big++;
    if (b.cells.length === 5 && Math.max(...b.cells.map((c) => c.x)) === 2 && b.cells.filter((c) => c.x === 1 && c.y === 1).length === 1 && b.cells.length === 5 && connectedGroups(b.cells).length === 1) stat.plus += Number(b.cells.filter((c) => [0, 1, 2].every((v) => b.cells.some((d) => d.x === 1 && d.y === v)) && [0, 1, 2].every((v) => b.cells.some((d) => d.y === 1 && d.x === v))).length > 0);
    if (b.cells.length === 3 && connectedGroups(b.cells).length === 1 && new Set(b.cells.map((c) => c.x)).size === 2 && new Set(b.cells.map((c) => c.y)).size === 2) stat.ell++;
    if (connectedGroups(b.cells).length > 1) stat.linked++;
  }
});

const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log(`levels: ${LEVELS.length}, boxes ${stat.boxes}, cats ${stat.cats}`);
console.log(`shapes: ${stat.big} boxes with 4+ cells (${Math.round((100 * stat.big) / stat.boxes)}%), ${stat.plus} plus-shaped, ${stat.ell} L-trominoes, ${stat.linked} rope-linked`);
console.log(`terrain:`, JSON.stringify(terr));
console.log(`optimal moves — first 10: ${avg(opts.slice(0, 10))}, 11-30: ${avg(opts.slice(10, 30))}, 31-60: ${avg(opts.slice(30, 60))}, 61-110: ${avg(opts.slice(60))}; longest ${Math.max(...opts)}`);
if (!(avg(opts.slice(60)) > avg(opts.slice(10, 30)) * 1.8)) fail(0, "difficulty does not ramp up enough");
console.log(errors ? `\n${errors} problem(s)` : "\nall levels verified");
process.exit(errors ? 1 : 0);
