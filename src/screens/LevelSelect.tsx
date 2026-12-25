import { useEffect, useRef } from "react";
import { ArrowLeft, Coins, Star } from "lucide-react";
import { LevelRec } from "../store/progress";
import { TOTAL_LEVELS } from "../game/levels";
import { snd } from "../audio/sound";

const COLS = 5;
const ROW_H = 76;
const NODE = 54;

/** Column of level `i` on a snake path: even rows run left → right, odd rows right → left. */
function placement(i: number) {
  const row = Math.floor(i / COLS);
  const k = i % COLS;
  const col = row % 2 === 0 ? k : COLS - 1 - k;
  return { row, col, xPct: ((col + 0.5) / COLS) * 100, y: row * ROW_H + ROW_H / 2 };
}

interface LevelSelectProps {
  coins: number;
  unlocked: number;
  levels: Record<number, LevelRec>;
  current: number;
  onBack: () => void;
  onPick: (index: number) => void;
}

export default function LevelSelect(props: LevelSelectProps) {
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      currentRef.current?.scrollIntoView({ block: "center", behavior: "auto" });
    }, 60);
    return () => clearTimeout(t);
  }, []);

  const rows = Math.ceil(TOTAL_LEVELS / COLS);
  const height = rows * ROW_H;
  const points = Array.from({ length: TOTAL_LEVELS }, (_, i) => {
    const p = placement(i);
    return { x: (p.col + 0.5) * 100, y: p.y };
  });
  const toPath = (list: { x: number; y: number }[]) => list.map((p) => `${p.x},${p.y}`).join(" ");
  const reached = points;

  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col overflow-hidden">
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        <button
          onClick={() => {
            snd.click();
            props.onBack();
          }}
          className="btn-press flex h-10 w-10 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]"
          aria-label="Назад"
        >
          <ArrowLeft size={20} strokeWidth={2.6} />
        </button>
        <div className="text-xl font-extrabold text-[color:var(--ink)]">Уровни</div>
        <div className="flex-1" />
        <div className="flex items-center gap-1 rounded-full border-2 border-[color:var(--coin-edge)] bg-[color:var(--surface)] px-3 py-1 font-extrabold text-[color:var(--coin-ink)]">
          <Coins size={16} className="text-[#e0a92e]" /> {props.coins}
        </div>
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-10 pt-2">
        <div className="relative" style={{ height }}>
          {/* the snake road */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${COLS * 100} ${height}`}
            preserveAspectRatio="none"
            aria-hidden
          >
            <polyline
              points={toPath(points)}
              fill="none"
              stroke="var(--line)"
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={toPath(reached)}
              fill="none"
              stroke="#7fd8be"
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              opacity={0.85}
            />
          </svg>

          {Array.from({ length: TOTAL_LEVELS }, (_, idx) => {
            const { xPct, y } = placement(idx);
            const rec = props.levels[idx];
            const isCurrent = idx === props.current && !rec;
            return (
              <button
                key={idx}
                ref={idx === props.current ? currentRef : undefined}
                onClick={() => {
                  snd.click();
                  props.onPick(idx);
                }}
                className={`btn-press absolute flex flex-col items-center justify-center rounded-2xl border-b-4 font-extrabold ${
                  rec
                      ? "border-[#57b392] bg-[#7fd8be] text-white"
                      : isCurrent
                        ? "border-[#d96b85] bg-[#ff8fa3] text-white"
                        : "border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]"
                }`}
                style={{
                  left: `${xPct}%`,
                  top: y,
                  width: NODE,
                  height: NODE,
                  marginLeft: -NODE / 2,
                  marginTop: -NODE / 2,
                  animation: isCurrent ? "badge-pulse 1.6s ease infinite" : undefined,
                }}
              >
                  <>
                    <span className="text-lg leading-none">{idx + 1}</span>
                    <span className="mt-0.5 flex gap-px">
                      {[0, 1, 2].map((s) => (
                        <Star
                          key={s}
                          size={9}
                          className={
                            rec && s < rec.stars
                              ? "fill-[#ffd75e] text-[#d9a020]"
                              : rec
                                ? "fill-white/30 text-white/30"
                                : "fill-[color:var(--star-off)] text-[color:var(--star-off)]"
                          }
                        />
                      ))}
                    </span>
                  </>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
