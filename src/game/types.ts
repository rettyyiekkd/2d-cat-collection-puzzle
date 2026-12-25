export interface Cell {
  x: number;
  y: number;
}

export interface Dir {
  x: number;
  y: number;
}

export const DIRS: Record<"up" | "down" | "left" | "right", Dir> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** What the impassable cells are made of. Purely visual. */
export type Terrain = "yarn" | "grass" | "sand" | "snow" | "gift";

export type Axis = "x" | "y";

export interface Block extends Cell {
  /** Negative ids share the selection and drag controls with non-negative box ids. */
  id: number;
  terrain: "sand" | "snow";
}

export interface HardRules {
  limitMs: number;
  blocks: Block[];
}

/**
 * A box is a set of cells (a polyomino, or several pieces tied together by a rope).
 * `cells` are relative to the anchor (x, y) and normalised so min dx = min dy = 0.
 */
export interface BoxDef {
  id: number;
  x: number;
  y: number;
  cells: Cell[];
  cap: number;
  color: number;
  axis?: Axis;
}

export interface CatDef {
  id: number;
  x: number;
  y: number;
  color: number;
  /** Absolute deadline in active play time, never a wall-clock timestamp. */
  deadlineMs?: number;
}

export interface LevelDef {
  w: number;
  h: number;
  terrain: Terrain;
  walls: Cell[];
  boxes: BoxDef[];
  cats: CatDef[];
  hard?: HardRules;
  /** Reference number of moves (optimum + 20%). The star limits are derived from it, see starLimits(). */
  par: number;
  /** Provably optimal number of moves. */
  opt: number;
}

export interface GBox extends BoxDef {
  need: number;
}

export type GCat = CatDef;

export type GameStatus = "playing" | "won" | "lost";

export interface GameState {
  w: number;
  h: number;
  walls: Cell[];
  boxes: GBox[];
  cats: GCat[];
  hard?: HardRules;
  moves: number;
  selectedId: number | null;
  status: GameStatus;
}

export interface CollectFx {
  cat: GCat;
  to: { x: number; y: number }; // float grid coords of the target
}

export interface MoveEvents {
  moved: boolean;
  reason?: "wall" | "box" | "overflow" | "color" | "axis" | "block";
  collected: CollectFx[];
  completed: GBox | null;
  win: boolean;
  movedBox: GBox | null;
}

export interface RocketFx {
  /** The box as it was before the hit. */
  box: GBox;
  /** Absolute cell that was destroyed. */
  cell: Cell;
  fragments: GBox[];
  /** Fragments that ended up needing no cats and vanished. */
  vanished: GBox[];
}

export interface PowerEvents {
  collected: CollectFx[];
  completed: GBox | null;
  win: boolean;
  balloonCat: GCat | null;
  rocket: RocketFx | null;
}

export type PowerKind = "balloon" | "eraser" | "rocket";

export const PRICES: Record<PowerKind, number> = {
  balloon: 5,
  eraser: 8,
  rocket: 12,
};
