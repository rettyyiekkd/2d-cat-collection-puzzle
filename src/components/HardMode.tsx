import { memo } from "react";
import { Cat as CatIcon, Clock3, Move, Timer } from "lucide-react";
import { clockDigits } from "../game/hard";
import type { Block } from "../game/types";
import Terrain from "./Terrain";

interface TimerProps {
  seconds: number;
  limitMs: number;
  running: boolean;
  cats: number;
}

export function RoundTimer({ seconds, limitMs, running, cats }: TimerProps) {
  const left = Math.max(0, limitMs / 1000 - seconds);
  return (
    <div className="round-timer flex shrink-0 items-center gap-3 px-4 py-1.5 font-extrabold tabular-nums" data-urgent={left <= 10}>
      <div role="timer" className="time-readout flex items-center gap-1.5 text-xl font-black">
        <Timer size={20} strokeWidth={2.6} />{clockDigits(left)}
      </div>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[color:var(--line)]">
        <div
          className="time-fill h-full rounded-full"
          style={{ animationDuration: `${limitMs}ms`, animationPlayState: running ? "running" : "paused" }}
        />
      </div>
      <div className="flex items-center gap-1 text-base" aria-label={`Котики: ${cats}`}>
        <CatIcon size={19} strokeWidth={2.5} />{cats}
      </div>
    </div>
  );
}

export function CatTimer({ deadlineMs, seconds, cell }: { deadlineMs: number; seconds: number; cell: number }) {
  const left = Math.max(0, deadlineMs / 1000 - seconds);
  return (
    <div
      className="cat-timer absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full font-black text-white tabular-nums"
      data-urgent={left <= 5}
      data-cat-timer={left}
      role="timer"
      style={{ fontSize: Math.max(10, Math.min(16, cell * 0.22)) }}
    >
      <Clock3 size="1em" strokeWidth={3} aria-hidden="true" />{left}
    </div>
  );
}

const ORIGIN = [{ x: 0, y: 0 }];

export const MovableBlock = memo(function MovableBlock({ terrain, cell, selected }: {
  terrain: Block["terrain"];
  cell: number;
  selected: boolean;
}) {
  const snow = terrain === "snow";
  return (
    <div className="relative flex h-full w-full items-center justify-center" style={{
      filter: "drop-shadow(0 3px 2px var(--shadow))",
    }}>
      <Terrain terrain={terrain} walls={ORIGIN} cell={cell} />
      <Move
        size={cell * 0.56} strokeWidth={2.7} aria-hidden="true"
        className="relative z-10" color={snow ? "#477aa4" : "#955f2b"}
        style={{ filter: "drop-shadow(0 1.5px 0 #ffffffbb)" }}
      />
      {selected && <div className="ring-glow absolute -inset-0.5 z-10 border-dashed border-[#ff8fa3]" style={{
        borderRadius: cell * 0.34, borderWidth: Math.max(2.5, cell * 0.045),
      }} />}
    </div>
  );
});