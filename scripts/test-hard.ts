import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIRS, type Dir } from "../src/game/types";
import { LEVELS } from "../src/game/levels.data";
import { HARD_PLANS } from "../src/game/hard.data";
import { firstDeadline, getHardLevel, hasHardMode, PlayClock, randomHardIndex, rateTime } from "../src/game/hard";
import { cellsOfBox, initState, isStuck, movePiece, piecesIn, useBalloon, useEraser, useRocket } from "../src/game/engine";
import { HARD_RUN_LIMIT, loadProgress, saveHardWin } from "../src/store/progress";
import { prepare, solve } from "./solver";

const solutions: [number, string][][] = JSON.parse(readFileSync(new URL("hard-solutions.json", import.meta.url), "utf8"));
const directions: Record<string, Dir> = { L: DIRS.left, R: DIRS.right, U: DIRS.up, D: DIRS.down };

assert.equal(hasHardMode({ 108: { stars: 3 } }), false);
assert.equal(hasHardMode({ 109: { stars: 1 } }), true);
assert.equal(HARD_PLANS.length, LEVELS.length);
assert.equal(solutions.length, LEVELS.length);
for (const prev of [null, 0, 52, 109]) {
  const pool = LEVELS.map((_, i) => i).filter((i) => i !== prev);
  assert.deepEqual(pool.map((_, j) => randomHardIndex(prev, () => (j + 0.5) / pool.length)), pool);
}

const base = JSON.stringify(LEVELS);
const axes = new Set<string>();
const materials = new Set<string>();
let catTimers = 0;
let timedRounds = 0;
let sliders = 0;
for (const [index, classic] of LEVELS.entries()) {
  const name = `Level ${index + 1}`;
  const level = getHardLevel(index);
  assert.ok(!classic.hard);
  assert.deepEqual(level.walls, classic.walls);
  assert.equal(level.cats.length, classic.cats.length);
  assert.deepEqual(level.boxes.map(({ axis, ...box }) => box), classic.boxes);
  assert.ok(level.hard.blocks.length && level.hard.limitMs > 0);

  const tiles = [...level.cats, ...level.walls, ...level.hard.blocks, ...level.boxes.flatMap(cellsOfBox)];
  assert.ok(tiles.every(({x, y}) => x >= 0 && x < level.w && y >= 0 && y < level.h), `${name}: outside board`);
  assert.equal(new Set(tiles.map(({x, y}) => x + level.w * y)).size, tiles.length, `${name}: overlap`);
  const timed = level.cats.filter((cat) => cat.deadlineMs != null);
  catTimers += timed.length;
  if (timed.length) timedRounds++;
  for (const cat of timed) assert.ok(cat.deadlineMs! > 0 && cat.deadlineMs! < level.hard.limitMs);

  let state = initState(level);
  assert.ok(!isStuck(state));
  const ids = piecesIn(state).map((piece) => piece.id);
  assert.equal(new Set(ids).size, ids.length);
  const rail = state.boxes.find((box) => box.axis)!;
  assert.ok(rail);
  axes.add(rail.axis!);
  for (const d of rail.axis === "x" ? [DIRS.up, DIRS.down] : [DIRS.left, DIRS.right]) {
    const blocked = movePiece(state, rail.id, d);
    assert.equal(blocked.s, state);
    assert.equal(blocked.ev.reason, "axis");
  }

  // No puzzle can be solved by treating all its new blocks as static walls.
  const fixed = { ...level, hard: undefined, walls: [...level.walls, ...level.hard.blocks] };
  assert.equal(solve(prepare(fixed), 130000).status, "unsolvable", `${name}: blocks can be ignored`);

  const moved = new Set<number>();
  let ms = 3000;
  for (const [piece, run] of solutions[index]) {
    // Include thinking time and switching pieces, not just raw keyboard speed.
    ms += 250;
    for (const letter of run) {
      ms += 500;
      assert.ok(firstDeadline(state)!.ms > ms, `${name}: too late at ${ms}`);
      const next = movePiece(state, ids[piece], directions[letter]);
      assert.equal(next.ev.moved, true, `${name}: ${next.ev.reason}`);
      if (ids[piece] < 0) {
        assert.deepEqual(next.s.cats, state.cats);
        assert.deepEqual(next.s.boxes, state.boxes);
      }
      moved.add(ids[piece]);
      state = next.s;
    }
  }
  assert.equal(state.status, "won", name);
  assert.equal(state.moves, 0, `${name}: hard mode must not count moves`);
  assert.equal(firstDeadline(state), null);
  assert.equal(rateTime(ms, level.hard.limitMs).stars, 3);
  for (const b of level.hard.blocks) {
    assert.ok(moved.has(b.id), `${name}: unused obstacle`);
    materials.add(b.terrain);
    sliders++;
  }
}
assert.equal(JSON.stringify(LEVELS), base, "classic boards changed");
assert.deepEqual([...axes].sort(), ["x", "y"]);
assert.deepEqual([...materials].sort(), ["sand", "snow"]);
assert.ok(timedRounds > 0 && timedRounds < LEVELS.length);
console.log(`PASS: ${LEVELS.length} timed solutions without powers, ${sliders} movable blocks, ${catTimers} deadlines in ${timedRounds} rounds`);

const sample = initState(getHardLevel(0));
assert.equal(solve(prepare(getHardLevel(0)), 1000).path.length, 3);
assert.equal(isStuck({ ...sample, hard: { ...sample.hard!, blocks: [] }, walls: [{ x: 1, y: 2 }, { x: 2, y: 4 }] }), true);
assert.equal(movePiece(sample, 0, DIRS.up).ev.reason, "block");
assert.equal(movePiece(sample, -1, DIRS.up).s, sample, "a block cannot cover a cat");
assert.equal(movePiece(sample, -1, DIRS.down).s, sample, "a block cannot cover a box");
assert.equal(useEraser(sample, -1).s, sample);
assert.equal(useBalloon(sample, 0).s, sample, "the timed cat must reach a box");
const rocket = useRocket(sample, 0, { x: 1, y: 3 });
assert.equal(rocket.s.boxes[0].axis, "y");
assert.equal(firstDeadline(rocket.s)?.ms, sample.hard!.limitMs);
assert.equal(firstDeadline(sample)?.ms, 14000);
const pair = initState(getHardLevel(2));
assert.equal(movePiece(pair, -1, DIRS.right).s, pair, "two obstacles cannot overlap");
const twoTimers = initState(getHardLevel(19));
assert.equal(firstDeadline(twoTimers)?.ms, 14000);
const urgent = firstDeadline(twoTimers)!.cat!;
const recipient = twoTimers.boxes.find((box) => box.color === urgent.color)!;
const rescued = useEraser(twoTimers, recipient.id).s;
assert.equal(firstDeadline(rescued)?.ms, 34000, "saving one cat does not cancel another deadline");
const clock = new PlayClock();
clock.resume(50);
clock.pause(1050);
assert.equal(clock.elapsed(90000), 1000);
clock.resume(90000);
assert.equal(clock.elapsed(90100), 1100);
const initial = loadProgress();
assert.equal(rateTime(11000, 20000).stars, 3);
assert.equal(rateTime(11001, 20000).stars, 2);
assert.equal(rateTime(16000, 20000).stars, 2);
assert.equal(rateTime(16001, 20000).stars, 1);
const first = saveHardWin(initial, 0, rateTime(13000, 20000));
const faster = saveHardWin(first, 0, rateTime(5000, 20000));
const slower = saveHardWin(faster, 0, rateTime(19000, 20000));
assert.equal(first.hardBest[0].stars, 2);
assert.ok(faster.hardBest[0].score > first.hardBest[0].score);
assert.equal(slower.hardBest[0].timeMs, 5000);
assert.equal(slower.hardFastestMs[0], 5000);
assert.deepEqual(slower.hardBest.map((run) => [run.level, run.timeMs]), [[1, 5000], [1, 13000], [1, 19000]]);
assert.equal(slower.hardScoreTotal, slower.hardBest.reduce((sum, run) => sum + run.score, 0));
assert.equal(slower.coins, initial.coins + 10);
assert.equal(slower.coinsTotal, initial.coinsTotal + 10);
assert.deepEqual(slower.levels, initial.levels);
assert.deepEqual(slower.best, initial.best);
console.log("PASS: deadlines, pause, powers, time scoring, rewards and isolated records");

assert.equal(HARD_RUN_LIMIT, 100);
let progress = initial;
const scores: number[] = [];
for (let i = 0; i < 130; i++) {
  const result = rateTime(1000 + (i * 631) % 18000, 20000);
  progress = saveHardWin(progress, 0, result);
  scores.push(result.score);
}
assert.equal(progress.hardScoreTotal, scores.reduce((sum, score) => sum + score, 0));
assert.deepEqual(progress.hardBest.map((r) => r.score), scores.sort((a, b) => b - a).slice(0, 100));
const low = rateTime(29999, 30000);
const outside = saveHardWin(progress, 1, low);
assert.deepEqual(outside.hardBest, progress.hardBest);
assert.equal(outside.hardScoreTotal, progress.hardScoreTotal + low.score);
assert.equal(outside.hardFastestMs[1], low.timeMs);
const tie = saveHardWin(saveHardWin(initial, 1, rateTime(15000, 30000)), 0, rateTime(10000, 20000));
assert.deepEqual(tie.hardBest.map((run) => run.level), [1, 2]);
console.log("PASS: top 100 by points, faster ties first, repeated and unranked wins still count");