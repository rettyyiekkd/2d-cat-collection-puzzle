import { useCallback, useEffect, useState } from "react";
import { PowerKind } from "../game/types";
import { getLevel, TOTAL_LEVELS } from "../game/levels";
import { DEFAULT_ACCENT, ThemeMode } from "../theme";
import { hasHolidayUnlock, HOLIDAY_LEVEL, MenuStyle } from "../game/holiday";
import { HardRecord, rateTime } from "../game/hard";

export interface LevelRec {
  stars: number;
  moves: number;
  score: number;
}

export interface ScoreEntry {
  level: number;
  moves: number;
  stars: number;
  score: number;
  date: number;
}

export interface HardRun extends HardRecord {
  level: number;
}

export const HARD_RUN_LIMIT = 100;

export interface Progress {
  coins: number;
  /** Every coin ever received: the starting ones plus each win, replays included. Spending never lowers it. */
  coinsTotal: number;
  unlocked: number; // kept for older saves; every level is open
  levels: Record<number, LevelRec>;
  hardBest: HardRun[];
  hardScoreTotal: number;
  /** Per-level stopwatch values for the win screen, independent of the leaderboard cutoff. */
  hardFastestMs: Record<number, number>;
  inv: Record<PowerKind, number>;
  muted: boolean;
  best: ScoreEntry[];
  theme: ThemeMode;
  accent: string;
  menuStyle: MenuStyle;
  holidayMenuUnlocked: boolean;
  holidayMenuSeen: boolean;
}

const KEY = "cats-in-box-v2";
const OLD_KEY = "cats-in-box-v1";

const DEFAULTS: Progress = {
  coins: 15,
  coinsTotal: 15,
  unlocked: TOTAL_LEVELS,
  levels: {},
  hardBest: [],
  hardScoreTotal: 0,
  hardFastestMs: {},
  inv: { balloon: 2, eraser: 1, rocket: 1 },
  muted: false,
  best: [],
  theme: "light",
  accent: DEFAULT_ACCENT,
  menuStyle: "classic",
  holidayMenuUnlocked: false,
  holidayMenuSeen: false,
};

/**
 * Applies today's star limits to an earlier result, so levels finished under the
 * stricter rules do not have to be replayed. Never lowers anything.
 */
function rerate<T extends LevelRec>(result: T, index: number): T {
  const { par } = getLevel(index);
  const stars = Math.max(result.stars, starsFor(result.moves, par));
  return { ...result, stars, score: Math.max(result.score, scoreFor(result.moves, par, stars)) };
}

/**
 * Saves made before the total was counted: earlier spending and replays are unknown,
 * so take the least it can be, judging by the wallet and by the finished levels.
 */
function estimateCoinsTotal(coins: number, levels: LevelRec[]): number {
  return Math.max(coins, levels.reduce((sum, rec) => sum + coinsForWin(rec.stars), DEFAULTS.coins));
}

type StoredProgress = Omit<Partial<Progress>, "hardBest"> & {
  hardBest?: HardRun[] | Record<number, HardRecord>;
};

function topHardRuns(runs: HardRun[]): HardRun[] {
  return runs.slice().sort((a, b) => b.score - a.score || a.timeMs - b.timeMs).slice(0, HARD_RUN_LIMIT);
}

function restoreHardScores(parsed: StoredProgress) {
  // Older saves kept one result per zero-based level. Count every known score
  // before trimming the list, without adding those scores again on reload.
  const records = Array.isArray(parsed.hardBest)
    ? parsed.hardBest
    : Object.entries(parsed.hardBest ?? {}).map(([key, r]) => ({ ...r, level: Number(key) + 1 }));
  const runs = records.filter((r) => r && Number.isInteger(r.level) && r.level >= 1 && r.level <= TOTAL_LEVELS
    && Number.isFinite(r.timeMs) && r.timeMs >= 0 && Number.isSafeInteger(r.score) && r.score >= 0);
  const hardFastestMs = { ...parsed.hardFastestMs };
  let knownScore = 0;
  for (const run of runs) {
    const index = run.level - 1;
    hardFastestMs[index] = Math.min(hardFastestMs[index] ?? Infinity, run.timeMs);
    knownScore += run.score;
  }
  return {
    hardBest: topHardRuns(runs),
    hardScoreTotal: Math.max(knownScore, parsed.hardScoreTotal ?? 0),
    hardFastestMs,
  };
}

function sanitize(parsed: StoredProgress): Progress {
  const levels: Record<number, LevelRec> = {};
  for (const [k, v] of Object.entries(parsed.levels ?? {})) {
    if (Number(k) < TOTAL_LEVELS) levels[Number(k)] = rerate(v, Number(k));
  }
  const coins = parsed.coins ?? DEFAULTS.coins;
  const holidayMenuUnlocked = hasHolidayUnlock(levels, parsed.holidayMenuUnlocked);
  return {
    ...DEFAULTS,
    ...parsed,
    coins,
    // Uses the stars as they were paid out, not the re-rated ones.
    coinsTotal: parsed.coinsTotal ?? estimateCoinsTotal(coins, Object.values(parsed.levels ?? {})),
    inv: { ...DEFAULTS.inv, ...(parsed.inv ?? {}) },
    levels,
    ...restoreHardScores(parsed),
    best: (parsed.best ?? [])
      .filter((b) => b.level <= TOTAL_LEVELS)
      .map((b) => rerate(b, b.level - 1))
      .sort((a, b) => b.score - a.score),
    unlocked: TOTAL_LEVELS,
    theme: parsed.theme === "dark" ? "dark" : "light",
    holidayMenuUnlocked,
    // Existing level-100 saves get the reward and a "new" badge, without a blocking popup.
    holidayMenuSeen: parsed.holidayMenuSeen ?? false,
    menuStyle: holidayMenuUnlocked && parsed.menuStyle === "holiday" ? "holiday" : "classic",
  };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw) as StoredProgress);
    // The levels were redesigned: keep the old wallet, start the map from scratch.
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const p = JSON.parse(old) as Partial<Progress>;
      return sanitize({ coins: p.coins, inv: p.inv, muted: p.muted });
    }
  } catch {
    /* fall through */
  }
  return { ...DEFAULTS, inv: { ...DEFAULTS.inv } };
}

/**
 * Most moves that still give three and two stars.
 * A little tighter than before (about eight moves), but never stricter than par,
 * and par is always above the optimal solution — so three stars stay possible on every level.
 */
export function starLimits(par: number): { three: number; two: number } {
  const three = Math.max(par, Math.ceil(par * 1.5) - 6);
  // Two stars never start lower than under the very first rule either.
  const two = Math.max(three + 2, Math.ceil(par * 1.5) + 1, Math.ceil(par * 2.5) - 4);
  return { three, two };
}

export function starsFor(moves: number, par: number): number {
  const { three, two } = starLimits(par);
  if (moves <= three) return 3;
  if (moves <= two) return 2;
  return 1;
}

export function scoreFor(moves: number, par: number, stars: number): number {
  return Math.max(50, stars * 300 + Math.max(0, par * 3 - moves) * 15 + 50);
}

export function coinsForWin(stars: number): number {
  return 3 + (stars === 3 ? 1 : 0);
}

export interface WinResult {
  stars: number;
  score: number;
  coins: number;
  isRecord: boolean;
  holidayUnlocked: boolean;
}

export interface HardWinResult extends HardRecord {
  coins: number;
  isRecord: boolean;
}

/** Time trials earn coins but never count towards the normal map or its move records. */
export function saveHardWin(p: Progress, index: number, result: HardRecord): Progress {
  const coins = coinsForWin(result.stars);
  return {
    ...p,
    coins: p.coins + coins,
    coinsTotal: p.coinsTotal + coins,
    hardScoreTotal: p.hardScoreTotal + result.score,
    hardBest: topHardRuns([...p.hardBest, { ...result, level: index + 1 }]),
    hardFastestMs: {
      ...p.hardFastestMs,
      [index]: Math.min(p.hardFastestMs[index] ?? Infinity, result.timeMs),
    },
  };
}

export function useProgress() {
  const [progress, setProgress] = useState<Progress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
      /* storage unavailable */
    }
  }, [progress]);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((p) => fn(p));
  }, []);

  const completeLevel = useCallback(
    (index: number, moves: number, par: number): WinResult => {
      const stars = starsFor(moves, par);
      const score = scoreFor(moves, par, stars);
      const coins = coinsForWin(stars);
      const prev = progress.levels[index];
      const isRecord = !prev || score > prev.score;
      const holidayUnlocked = index + 1 === HOLIDAY_LEVEL && !hasHolidayUnlock(progress.levels, progress.holidayMenuUnlocked);
      update((p) => {
        const old = p.levels[index];
        const rec: LevelRec = !old
          ? { stars, moves, score }
          : {
              stars: Math.max(old.stars, stars),
              moves: Math.min(old.moves, moves),
              score: Math.max(old.score, score),
            };
        const entry: ScoreEntry = { level: index + 1, moves, stars, score, date: Date.now() };
        const best = [...p.best, entry].sort((a, b) => b.score - a.score).slice(0, 10);
        const justUnlocked = index + 1 === HOLIDAY_LEVEL && !hasHolidayUnlock(p.levels, p.holidayMenuUnlocked);
        return {
          ...p,
          coins: p.coins + coins,
          coinsTotal: p.coinsTotal + coins,
          unlocked: TOTAL_LEVELS,
          levels: { ...p.levels, [index]: rec },
          best,
          holidayMenuUnlocked: p.holidayMenuUnlocked || index + 1 === HOLIDAY_LEVEL,
          holidayMenuSeen: justUnlocked ? false : p.holidayMenuSeen,
        };
      });
      return { stars, score, coins, isRecord, holidayUnlocked };
    },
    [progress.levels, progress.holidayMenuUnlocked, update]
  );

  const completeHardLevel = useCallback(
    (index: number, timeMs: number, limitMs: number): HardWinResult => {
      const result = rateTime(timeMs, limitMs);
      const isRecord = timeMs < (progress.hardFastestMs[index] ?? Infinity);
      update((p) => saveHardWin(p, index, result));
      return { ...result, coins: coinsForWin(result.stars), isRecord };
    },
    [progress.hardFastestMs, update]
  );

  const addCoins = useCallback(
    (n: number) =>
      update((p) => ({ ...p, coins: Math.max(0, p.coins + n), coinsTotal: p.coinsTotal + Math.max(0, n) })),
    [update]
  );

  const buy = useCallback(
    (kind: PowerKind, price: number): boolean => {
      if (progress.coins < price) return false;
      update((p) =>
        p.coins >= price
          ? { ...p, coins: p.coins - price, inv: { ...p.inv, [kind]: p.inv[kind] + 1 } }
          : p
      );
      return true;
    },
    [progress.coins, update]
  );

  const consume = useCallback(
    (kind: PowerKind) =>
      update((p) => (p.inv[kind] > 0 ? { ...p, inv: { ...p.inv, [kind]: p.inv[kind] - 1 } } : p)),
    [update]
  );

  const toggleMute = useCallback(() => update((p) => ({ ...p, muted: !p.muted })), [update]);
  const setTheme = useCallback((theme: ThemeMode) => update((p) => ({ ...p, theme })), [update]);
  const setAccent = useCallback((accent: string) => update((p) => ({ ...p, accent })), [update]);
  const setMenuStyle = useCallback(
    (menuStyle: MenuStyle) =>
      update((p) => {
        if (menuStyle === "holiday" && !hasHolidayUnlock(p.levels, p.holidayMenuUnlocked)) return p;
        return { ...p, menuStyle, holidayMenuSeen: p.holidayMenuUnlocked ? true : p.holidayMenuSeen };
      }),
    [update]
  );
  const markHolidayMenuSeen = useCallback(
    () => update((p) => (p.holidayMenuUnlocked && !p.holidayMenuSeen ? { ...p, holidayMenuSeen: true } : p)),
    [update]
  );

  const resetAll = useCallback(
    () =>
      setProgress((p) => ({
        ...DEFAULTS,
        inv: { ...DEFAULTS.inv },
        theme: p.theme,
        accent: p.accent,
        muted: p.muted,
      })),
    []
  );

  return { progress, completeLevel, completeHardLevel, addCoins, buy, consume, toggleMute, setTheme, setAccent, setMenuStyle, markHolidayMenuSeen, resetAll };
}

export function totalScore(p: Progress): number {
  return Object.values(p.levels).reduce((a, r) => a + r.score, 0);
}

export function totalStars(p: Progress): number {
  return Object.values(p.levels).reduce((a, r) => a + r.stars, 0);
}

export function levelsDone(p: Progress): number {
  return Object.keys(p.levels).length;
}
