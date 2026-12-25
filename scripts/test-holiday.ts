import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { hasHolidayUnlock, HOLIDAY_LEVEL, nextLevelIndex } from "../src/game/holiday";
import { LogoArt } from "../src/components/LogoArt";
import HolidayGarland from "../src/components/HolidayMenuArt";
import Terrain from "../src/components/Terrain";

assert.equal(HOLIDAY_LEVEL, 100);
assert.equal(hasHolidayUnlock({}, false), false);
assert.equal(hasHolidayUnlock({ 98: {} }, false), false);
assert.equal(hasHolidayUnlock({ 100: {} }, false), false);
assert.equal(hasHolidayUnlock({ 99: {} }, false), true);
assert.equal(hasHolidayUnlock({}, true), true);
assert.equal(nextLevelIndex({}, 110), 0);
assert.equal(nextLevelIndex({ 0: {}, 2: {} }, 110), 1);
assert.equal(nextLevelIndex(Object.fromEntries(Array.from({ length: 110 }, (_, i) => [i, {}])), 110), 109);
console.log("PASS: holiday unlock is tied to level 100; next unfinished level stays correct");

const gift = renderToStaticMarkup(React.createElement(Terrain, {
  terrain: "gift", walls: [{ x: 0, y: 0 }], cell: 48,
}));
assert.ok(gift.includes("clipPath"));
assert.ok(gift.includes("data-terrain=\"gift\""));
assert.ok(!gift.includes("#F6E8D2"));
assert.ok(!gift.includes('width="40" height="40"'));
assert.ok(gift.includes("#FF597B"));
assert.ok(gift.includes('data-gift-bow="true" stroke="#FFF08A"'), "the bow follows the ribbon colour");
const bowGroup = gift.match(/<g data-gift-bow[^>]*>.*?<\/g>/)?.[0] ?? "";
assert.ok(bowGroup.length > 0, "the bow group exists");
const loops = bowGroup.match(/<path d="([^"]+)" fill="none"\s*\/?>(?:<\/path>)?/);
assert.ok(loops, "the loops are an unfilled stroke");
const knot = bowGroup.match(/<circle[^>]*fill="([^"]+)"[^>]*\/?>/);
assert.ok(knot, "the knot exists");
// exactly one colour: the group stroke and the knot fill are the same, and there is no second stroke
assert.equal(knot[1], bowGroup.match(/stroke="([^"]+)"/)[1], "the bow uses a single colour");
const strokes = [...bowGroup.matchAll(/stroke="([^"]+)"/g)].map((m) => m[1]).filter((v) => v !== "none");
assert.deepEqual(strokes, [knot[1]], "the only stroke colour is the knot colour: no outline in a second colour");
assert.equal(bowGroup.match(/stroke-width="([\d.]+)"/)[1], "2.6", "the ribbon is thick");
// small: under half the tile in width and under a third in height, strokes included (the old bow was 34 x 19)
const pts = [...loops[1].matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2 === 1);
const width = Math.max(...xs) - Math.min(...xs) + 2.6, height = Math.max(...ys) - Math.min(...ys) + 2.6;
assert.ok(width < 20 && height < 13.3, `the bow fits in ${width} x ${height} of a 40 x 40 tile`);
console.log("PASS: gifts have a transparent cell, vivid wrapping and thick bows with empty loops");

const classic = renderToStaticMarkup(React.createElement(LogoArt, { holiday: false }));
const holiday = renderToStaticMarkup(React.createElement(LogoArt, { holiday: true }));
assert.ok(classic.includes('data-menu-style="classic"'));
assert.ok(holiday.includes('data-menu-style="holiday"'));
assert.equal((holiday.match(/fill="#FFF8F0"/g) ?? []).length, 1);
assert.ok(holiday.includes('height="90"'));
assert.ok(holiday.includes("#ED5268"));
console.log("PASS: classic art is preserved; holiday box has exactly one centered white stripe");

const garland = renderToStaticMarkup(React.createElement(HolidayGarland));
assert.equal((garland.match(/class="holiday-led"/g) ?? []).length, 87);
assert.ok(garland.includes('data-testid="fir-branch"'));
assert.equal((garland.match(/data-testid="hanging-bauble"/g) ?? []).length, 5);
assert.equal((garland.match(/data-testid="hanging-candy"/g) ?? []).length, 4);
assert.equal((garland.match(/data-testid="background-snowflake"/g) ?? []).length, 10);
assert.equal((garland.match(/class="holiday-falling-flake"/g) ?? []).length, 34);
assert.ok(garland.includes('preserveAspectRatio="none"'));
console.log("PASS: garland has 87 small LEDs, a fir branch, hanging ornaments/candy, snowflakes and falling snow");
