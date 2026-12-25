export type MenuStyle = "classic" | "holiday";

export const HOLIDAY_LEVEL = 100;

/** The reward is tied to completing level 100, not to simply opening it. */
export function hasHolidayUnlock(levels: Record<number, unknown>, unlocked = false): boolean {
  return unlocked || Boolean(levels[HOLIDAY_LEVEL - 1]);
}

/** Levels are all open, but the play button still points to the next unfinished one. */
export function nextLevelIndex(levels: Record<number, unknown>, total: number): number {
  for (let i = 0; i < total; i++) if (!levels[i]) return i;
  return Math.max(0, total - 1);
}
