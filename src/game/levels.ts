import { LevelDef } from "./types";
import { LEVELS } from "./levels.data";

export const TOTAL_LEVELS = LEVELS.length;

export function getLevel(index: number): LevelDef {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}
