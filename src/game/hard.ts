import { HARD_PLANS } from "./hard.data";
import { getLevel, TOTAL_LEVELS } from "./levels";
import type { Axis, Block, GameState, GCat, HardRules, LevelDef } from "./types";

export interface HardPlan {
  rail: [boxId: number, axis: Axis];
  cats: [id: number, x: number, y: number][];
  blocks: [x: number, y: number, terrain: Block["terrain"]][];
  timers: [id: number, seconds: number][];
  seconds: number;
}

const HARD_UNLOCK_LEVEL = 110;

export function hasHardMode(levels: Record<number, unknown>): boolean {
  return Boolean(levels[HARD_UNLOCK_LEVEL - 1]);
}

export function randomHardIndex(previous: number | null, random = Math.random): number {
  if (previous === null) return Math.floor(random() * TOTAL_LEVELS);
  const choice = Math.floor(random() * (TOTAL_LEVELS - 1));
  return choice >= previous ? choice + 1 : choice;
}

/** Each board has a repeatable timed variant so personal bests are comparable. */
export function getHardLevel(index: number): LevelDef & { hard: HardRules } {
  const base = getLevel(index);
  const plan = HARD_PLANS[index];
  const [boxId, axis] = plan.rail;
  return {
    ...base,
    boxes: base.boxes.map((box) => box.id === boxId ? { ...box, axis } : box),
    cats: base.cats.map((cat) => {
      const moved = plan.cats.find(([id]) => cat.id === id);
      const timed = plan.timers.find(([id]) => cat.id === id);
      const copy = moved ? { ...cat, x: moved[1], y: moved[2] } : { ...cat };
      if (timed) copy.deadlineMs = timed[1] * 1000;
      return copy;
    }),
    hard: {
      limitMs: plan.seconds * 1000,
      blocks: plan.blocks.map(([x, y, terrain], i) => ({ id: -1 - i, x, y, terrain })),
    },
  };
}

export interface Deadline {
  ms: number;
  cat?: GCat;
}

/** Undo can restore a cat but never the time spent before undoing. */
export function firstDeadline(state: GameState): Deadline | null {
  if (!state.hard || state.status !== "playing") return null;
  let first: Deadline = { ms: state.hard.limitMs };
  for (const cat of state.cats) {
    if (cat.deadlineMs != null && cat.deadlineMs < first.ms) first = { ms: cat.deadlineMs, cat };
  }
  return first;
}

/** A single monotonic clock for the board and every individual cat. */
export class PlayClock {
  private started: number | null = null;
  private spent = 0;

  get running() { return this.started !== null; }

  resume(now = performance.now()) {
    this.started ??= now;
  }

  pause(now = performance.now()) {
    this.spent = this.elapsed(now);
    this.started = null;
  }

  elapsed(now = performance.now()) {
    return this.spent + (this.started === null ? 0 : Math.max(0, now - this.started));
  }
}

export function clockDigits(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

export function finishTime(ms: number): string {
  return `${clockDigits(Math.floor(ms / 1000))},${String(Math.floor(ms / 10) % 100).padStart(2, "0")}`;
}

export interface HardRecord {
  timeMs: number;
  stars: number;
  score: number;
}

export function rateTime(timeMs: number, limitMs: number): HardRecord {
  const fraction = timeMs / limitMs;
  const stars = fraction <= 0.55 ? 3 : fraction <= 0.8 ? 2 : 1;
  const score = stars * 300 + Math.round(5000 * (1 - fraction));
  return { timeMs, stars, score };
}