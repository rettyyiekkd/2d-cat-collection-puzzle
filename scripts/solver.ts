/**
 * Exact solver used offline to generate and verify levels.
 *
 * Rules mirrored from src/game/engine.ts (each colour has exactly one box and the
 * box quota equals the number of cats of that colour):
 *  - a box moves one cell; every cell must be inside the board, not a wall, and not on another box;
 *  - cats of a different colour block the box, own-colour cats are collected;
 *  - a box with nothing left to collect vanishes and stops blocking;
 *  - hard-mode blocks occupy one cell, never collect cats and never vanish.
 */
import type { LevelDef } from "../src/game/types";

export const DX = [0, 0, -1, 1];
export const DY = [-1, 1, 0, 0];
export const DIR_CHARS = "UDLR";
const FINISHED = 63;

export interface Prepared {
  W: number;
  H: number;
  N: number;
  nb: number;
  nc: number;
  bw: number[];
  bh: number[];
  valid: Uint8Array[];
  occLo: Int32Array[];
  occHi: Int32Array[];
  foreign: Int32Array[];
  own: Int32Array[];
  ownMask: number[];
  start: number[];
  mask0: number;
  pow: number[];
  maskMul: number;
}

export function prepare(level: LevelDef): Prepared {
  const W = level.w;
  const H = level.h;
  const N = W * H;
  if (N > 63) throw new Error("board too large for solver");
  const pieces = [...level.boxes, ...(level.hard?.blocks ?? []).map((block) => ({
    ...block, cells: [{ x: 0, y: 0 }], cap: 0, color: -1, axis: undefined,
  }))];
  const nb = pieces.length;
  const nc = level.cats.length;
  if (nc > 24 || nc + 6 * nb > 53) throw new Error("board exceeds solver state key size");

  const wall = new Uint8Array(N);
  for (const c of level.walls) wall[c.y * W + c.x] = 1;
  const catAt = new Int32Array(N).fill(-1);
  level.cats.forEach((c, i) => {
    catAt[c.y * W + c.x] = i;
  });

  const ownMask = pieces.map((b) => {
    let m = 0;
    level.cats.forEach((c, i) => {
      if (c.color === b.color) m |= 1 << i;
    });
    return m;
  });

  const bw: number[] = [];
  const bh: number[] = [];
  const valid: Uint8Array[] = [];
  const occLo: Int32Array[] = [];
  const occHi: Int32Array[] = [];
  const foreign: Int32Array[] = [];
  const own: Int32Array[] = [];

  pieces.forEach((b, bi) => {
    const w = Math.max(...b.cells.map((c) => c.x)) + 1;
    const h = Math.max(...b.cells.map((c) => c.y)) + 1;
    bw.push(w);
    bh.push(h);
    const v = new Uint8Array(N);
    const lo = new Int32Array(N);
    const hi = new Int32Array(N);
    const f = new Int32Array(N);
    const o = new Int32Array(N);
    for (let y = 0; y + h <= H; y++) {
      for (let x = 0; x + w <= W; x++) {
        if ((b.axis === "x" && y !== b.y) || (b.axis === "y" && x !== b.x)) continue;
        const a = y * W + x;
        let ok = 1;
        let l = 0;
        let hh = 0;
        let ff = 0;
        let oo = 0;
        for (const c of b.cells) {
          const ci = (y + c.y) * W + (x + c.x);
          if (wall[ci]) ok = 0;
          if (ci < 32) l |= 1 << ci;
          else hh |= 1 << (ci - 32);
          const k = catAt[ci];
          if (k >= 0) {
            if (ownMask[bi] & (1 << k)) oo |= 1 << k;
            else ff |= 1 << k;
          }
        }
        v[a] = ok;
        lo[a] = l;
        hi[a] = hh;
        f[a] = ff;
        o[a] = oo;
      }
    }
    valid.push(v);
    occLo.push(lo);
    occHi.push(hi);
    foreign.push(f);
    own.push(o);
  });

  let mask0 = 0;
  for (let i = 0; i < nc; i++) mask0 |= 1 << i;
  const pow: number[] = [];
  for (let b = 0; b < nb; b++) pow.push(Math.pow(64, b));

  return {
    W,
    H,
    N,
    nb,
    nc,
    bw,
    bh,
    valid,
    occLo,
    occHi,
    foreign,
    own,
    ownMask,
    start: pieces.map((b) => b.y * W + b.x),
    mask0,
    pow,
    maskMul: Math.pow(64, nb),
  };
}

export interface SolveResult {
  status: "solved" | "unsolvable" | "cap";
  /** [boxIndex, dirIndex] per move. */
  path: number[][];
  states: number;
}

export function solve(pre: Prepared, cap = 300000): SolveResult {
  const { W, H, nb, bw, bh, valid, occLo, occHi, foreign, own, ownMask, pow, maskMul } = pre;
  if (pre.mask0 === 0) return { status: "solved", path: [], states: 1 };

  const keyArr = new Float64Array(cap);
  const posArr = new Uint8Array(cap * nb);
  const maskArr = new Int32Array(cap);
  const parent = new Int32Array(cap);
  const move = new Int16Array(cap);
  const seen = new Set<number>();

  let posKey0 = 0;
  for (let b = 0; b < nb; b++) {
    posArr[b] = pre.start[b];
    posKey0 += pre.start[b] * pow[b];
  }
  maskArr[0] = pre.mask0;
  keyArr[0] = pre.mask0 * maskMul + posKey0;
  parent[0] = -1;
  seen.add(keyArr[0]);
  let tail = 1;

  const lo = new Int32Array(nb);
  const hi = new Int32Array(nb);

  for (let head = 0; head < tail; head++) {
    const base = head * nb;
    const mask = maskArr[head];
    const key = keyArr[head];
    const posKey = key - mask * maskMul;
    for (let b = 0; b < nb; b++) {
      const p = posArr[base + b];
      if (p === FINISHED) {
        lo[b] = 0;
        hi[b] = 0;
      } else {
        lo[b] = occLo[b][p];
        hi[b] = occHi[b][p];
      }
    }
    for (let b = 0; b < nb; b++) {
      const a = posArr[base + b];
      if (a === FINISHED) continue;
      let ol = 0;
      let oh = 0;
      for (let b2 = 0; b2 < nb; b2++) {
        if (b2 === b) continue;
        ol |= lo[b2];
        oh |= hi[b2];
      }
      const x = a % W;
      const y = (a / W) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d];
        const ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx > W - bw[b] || ny > H - bh[b]) continue;
        const na = ny * W + nx;
        if (!valid[b][na]) continue;
        if (mask & foreign[b][na]) continue;
        if ((occLo[b][na] & ol) !== 0 || (occHi[b][na] & oh) !== 0) continue;
        const newMask = mask & ~own[b][na];
        const finished = ownMask[b] !== 0 && (newMask & ownMask[b]) === 0;
        const newPos = finished ? FINISHED : na;
        const nkey = newMask * maskMul + (posKey + (newPos - a) * pow[b]);
        if (seen.has(nkey)) continue;
        if (tail >= cap) return { status: "cap", path: [], states: tail };
        seen.add(nkey);
        const nbase = tail * nb;
        for (let q = 0; q < nb; q++) posArr[nbase + q] = posArr[base + q];
        posArr[nbase + b] = newPos;
        maskArr[tail] = newMask;
        keyArr[tail] = nkey;
        parent[tail] = head;
        move[tail] = b * 4 + d;
        if (newMask === 0) {
          const path: number[][] = [];
          for (let at = tail; parent[at] >= 0; at = parent[at]) {
            path.push([(move[at] / 4) | 0, move[at] % 4]);
          }
          path.reverse();
          return { status: "solved", path, states: tail + 1 };
        }
        tail++;
      }
    }
  }
  return { status: "unsolvable", path: [], states: tail };
}

/**
 * How many boxes could finish by themselves if every other box stood still.
 * The fewer there are, the more the boxes depend on each other.
 */
export function aloneCount(pre: Prepared): number {
  const { W, H, nb, nc, bw, bh, valid, occLo, occHi, foreign, own, ownMask } = pre;
  let count = 0;
  for (let b = 0; b < nb; b++) {
    if (ownMask[b] === 0) continue;
    let ol = 0;
    let oh = 0;
    for (let b2 = 0; b2 < nb; b2++) {
      if (b2 === b) continue;
      ol |= occLo[b2][pre.start[b2]];
      oh |= occHi[b2][pre.start[b2]];
    }
    const mul = Math.pow(2, nc);
    const seen = new Set<number>();
    const queue: number[] = [pre.start[b] * mul + ownMask[b]];
    seen.add(queue[0]);
    let ok = false;
    for (let head = 0; head < queue.length && !ok; head++) {
      const a = Math.floor(queue[head] / mul);
      const rem = queue[head] - a * mul;
      const x = a % W;
      const y = (a / W) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d];
        const ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx > W - bw[b] || ny > H - bh[b]) continue;
        const na = ny * W + nx;
        if (!valid[b][na] || foreign[b][na] !== 0) continue;
        if ((occLo[b][na] & ol) !== 0 || (occHi[b][na] & oh) !== 0) continue;
        const nrem = rem & ~own[b][na];
        if (nrem === 0) {
          ok = true;
          break;
        }
        const nk = na * mul + nrem;
        if (!seen.has(nk)) {
          seen.add(nk);
          queue.push(nk);
        }
      }
    }
    if (ok) count++;
  }
  return count;
}

export function switchesIn(path: number[][]): number {
  let n = 0;
  for (let i = 1; i < path.length; i++) if (path[i][0] !== path[i - 1][0]) n++;
  return n;
}

/** Group a path into [boxIndex, "UDLR..."] runs. */
export function pathToRuns(path: number[][]): [number, string][] {
  const runs: [number, string][] = [];
  for (const [b, d] of path) {
    const last = runs[runs.length - 1];
    if (last && last[0] === b) last[1] += DIR_CHARS[d];
    else runs.push([b, DIR_CHARS[d]]);
  }
  return runs;
}
