/** Star limits, re-rating of older saves and the lifetime coin counter. */
import assert from "node:assert/strict";
import { LEVELS } from "../src/game/levels.data";
import { loadProgress, scoreFor, starLimits, starsFor, type Progress } from "../src/store/progress";

/* ---------------- star limits on every level ---------------- */

/** The rule used before: 3 stars up to par, 2 stars up to par * 1.5 + 1. */
const oldStars = (moves: number, par: number) => (moves <= par ? 3 : moves <= Math.ceil(par * 1.5) + 1 ? 2 : 1);

/** The limits that turned out to be a bit too easy. */
const easy = (par: number) => ({ three: Math.ceil(par * 1.5) + 2, two: Math.ceil(par * 2.5) + 4 });

const cuts: number[] = [];
LEVELS.forEach(({ par, opt }, i) => {
  const n = i + 1;
  const { three, two } = starLimits(par);
  const was = easy(par);

  // three stars stay possible: the limit is never below par, and par is never below the optimum
  assert.ok(par >= opt, `level ${n}: par ${par} >= optimum ${opt}`);
  assert.ok(three >= par && three >= opt, `level ${n}: 3 stars up to ${three} (par ${par}, optimum ${opt})`);
  assert.equal(starsFor(opt, par), 3, `level ${n}: the optimal solution earns 3 stars`);

  // a little tighter than before, but only a little
  cuts.push(was.three - three);
  assert.ok(was.three - three >= 0 && was.three - three <= 10, `level ${n}: 3-star limit cut by ${was.three - three}`);
  assert.ok(was.two - two >= 0 && was.two - two <= 10, `level ${n}: 2-star limit cut by ${was.two - two}`);
  if (par >= 12) assert.ok(was.three - three >= 5, `level ${n}: cut by at least 5 moves`);

  assert.ok(three < two, `level ${n}: three-star limit is below the two-star limit`);
  assert.equal(starsFor(three, par), 3);
  assert.equal(starsFor(three + 1, par), 2);
  assert.equal(starsFor(two, par), 2);
  assert.equal(starsFor(two + 1, par), 1);

  // never stricter than the very first rule
  for (let moves = 0; moves <= two + 5; moves++) {
    assert.ok(starsFor(moves, par) >= oldStars(moves, par), `level ${n}: ${moves} moves never lose a star`);
  }
});
const byCut = cuts.reduce<Record<number, number>>((acc, c) => ({ ...acc, [c]: (acc[c] ?? 0) + 1 }), {});
console.log(
  `PASS: all ${LEVELS.length} levels can be finished with 3 stars; limits cut by ${Object.entries(byCut).map(([k, v]) => `${k} moves on ${v}`).join(", ")}`
);

/* ---------------- saves ---------------- */

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
});
const load = (key: string, save: object | null): Progress => {
  store.clear();
  if (save) store.set(key, JSON.stringify(save));
  return loadProgress();
};
const V2 = "cats-in-box-v2";

const fresh = load(V2, null);
assert.equal(fresh.coins, 15);
assert.equal(fresh.coinsTotal, 15);

// A save from before this change: level 1 perfect, level 20 a little over par (2 stars), level 60 far over (1 star).
const played = (level: number, moves: number) => {
  const { par } = LEVELS[level - 1];
  const stars = oldStars(moves, par);
  return { stars, moves, score: scoreFor(moves, par, stars) };
};
const wins = { 1: played(1, 2), 20: played(20, LEVELS[19].par + 4), 60: played(60, LEVELS[59].par * 2) };
assert.deepEqual([wins[1].stars, wins[20].stars, wins[60].stars], [3, 2, 1]);
const old = {
  coins: 9,
  levels: { 0: wins[1], 19: wins[20], 59: wins[60] },
  best: [20, 60, 1].map((level, i) => ({ level, date: i, ...wins[level as 1 | 20 | 60] })),
};
// The same moves are now worth one more star (300 points) on levels 20 and 60.
const expected = { 1: wins[1].score, 20: wins[20].score + 300, 60: wins[60].score + 300 };
const migrated = load(V2, old);
assert.deepEqual([0, 19, 59].map((i) => migrated.levels[i].stars), [3, 3, 2]);
assert.deepEqual([0, 19, 59].map((i) => migrated.levels[i].score), [expected[1], expected[20], expected[60]]);
assert.deepEqual(
  migrated.best.map((b) => [b.level, b.stars, b.score]),
  [[20, 3, expected[20]], [60, 2, expected[60]], [1, 3, expected[1]]]
);
// 15 to start with + 4 (three stars) + 3 + 3, although the wallet is down to 9
assert.equal(migrated.coins, 9);
assert.equal(migrated.coinsTotal, 25);
assert.equal(load(V2, { ...old, coins: 200 }).coinsTotal, 200, "never less than what is in the wallet");
console.log("PASS: finished levels are re-rated, never lowered; the coin total is restored from the wallet and the levels");

const again = load(V2, migrated);
assert.deepEqual(again, migrated, "loading the same save twice changes nothing");
assert.equal(load(V2, { ...migrated, coins: 0 }).coinsTotal, 25, "an empty wallet does not lower the total");
assert.equal(load("cats-in-box-v1", { coins: 77, inv: { balloon: 1, eraser: 0, rocket: 0 }, muted: false }).coinsTotal, 77);
console.log("PASS: reloading is stable and spending does not lower the total");

const legacyTimes = Object.fromEntries(LEVELS.map((_, index) => [index, {
  timeMs: 2000 + index * 10, stars: 3, score: 5000 + index,
}]));
const withTimes = load(V2, { ...old, hardBest: legacyTimes });
assert.equal(withTimes.hardScoreTotal, Object.values(legacyTimes).reduce((sum, r) => sum + r.score, 0));
assert.equal(withTimes.hardBest.length, 100);
assert.equal(withTimes.hardBest[0].level, 110);
assert.equal(withTimes.hardBest[99].level, 11);
assert.equal(withTimes.hardFastestMs[0], 2000);
assert.deepEqual(load(V2, withTimes), withTimes, "reloading must not count old records again");
assert.deepEqual(withTimes.best, migrated.best);
assert.equal(withTimes.coinsTotal, migrated.coinsTotal);
console.log("PASS: older per-level hard records migrate once, including points beyond the cutoff");
