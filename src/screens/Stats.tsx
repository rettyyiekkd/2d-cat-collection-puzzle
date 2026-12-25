import { useState } from "react";
import { ArrowLeft, Coins, Star, Timer, Trophy } from "lucide-react";
import { HARD_RUN_LIMIT, Progress, levelsDone, totalScore, totalStars } from "../store/progress";
import { snd } from "../audio/sound";
import ResetProgress from "../components/ResetProgress";
import { TOTAL_LEVELS } from "../game/levels";
import { finishTime, hasHardMode } from "../game/hard";

interface StatsProps {
  progress: Progress;
  onBack: () => void;
  onReset: () => void;
}

const summaryCell = "rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] px-1 py-3 text-center";
const summaryValue = "whitespace-nowrap text-2xl font-extrabold text-[color:var(--ink)] max-[359px]:text-xl";

function ClassicSummary({ progress }: { progress: Progress }) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2">
      <div className={summaryCell}>
        <Trophy size={20} className="mx-auto mb-1 text-[#d9a020]" />
        <div className={summaryValue}>{totalScore(progress)}</div>
        <div className="text-[11px] font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Очки</div>
      </div>
      <div className={summaryCell}>
        <Star size={20} className="mx-auto mb-1 fill-[#ffd75e] text-[#d9a020]" />
        <div className={summaryValue}>
          {totalStars(progress)}
          <span className="text-sm text-[color:var(--ink-3)]">/{TOTAL_LEVELS * 3}</span>
        </div>
        <div className="text-[11px] font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Звёзды</div>
      </div>
      <div className={summaryCell}>
        <Coins size={20} className="mx-auto mb-1 text-[#e0a92e]" />
        <div className={summaryValue}>{progress.coinsTotal}</div>
        <div className="text-[11px] font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Монеты</div>
      </div>
    </div>
  );
}

export default function Stats({ progress, onBack, onReset }: StatsProps) {
  const [showHard, setShowHard] = useState(false);
  const unlocked = hasHardMode(progress.levels);
  const hard = unlocked && showHard;
  const rows = hard ? progress.hardBest : progress.best;

  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col overflow-hidden">
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        <button
          onClick={() => {
            snd.click();
            onBack();
          }}
          className="btn-press flex h-10 w-10 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]"
          aria-label="Назад"
        >
          <ArrowLeft size={20} strokeWidth={2.6} />
        </button>
        <div className="text-xl font-extrabold text-[color:var(--ink)]">Рекорды</div>
      </header>

      {unlocked && (
        <div className="mx-4 mb-3 flex shrink-0 rounded-2xl bg-[color:var(--line)] p-1 text-sm font-extrabold">
          {[false, true].map((isHard) => (
            <button
              key={String(isHard)}
              aria-pressed={isHard === hard}
              onClick={() => { snd.click(); setShowHard(isHard); }}
              className={`btn-press flex-1 rounded-xl py-2 ${
                isHard === hard ? "bg-[color:var(--surface-hi)] text-[color:var(--ink)] shadow-sm" : ""
              }`}
            >
              {isHard ? "hard mode" : "обычный"}
            </button>
          ))}
        </div>
      )}

      <div key={hard ? "hard" : "classic"} className="no-scrollbar flex-1 overflow-y-auto px-4 pb-8">
        {hard ? (
          <div className="pb-5 pt-2 text-center">
            <h2 className="text-sm font-extrabold text-[color:var(--ink-2)]">Суммарный счёт</h2>
            <div className="mt-1 flex items-center justify-center gap-2 text-4xl font-black tabular-nums">
              <Trophy size={27} strokeWidth={2.3} className="fill-[#ffd75e] text-[#c68c16]" />
              <span>{progress.hardScoreTotal.toLocaleString("ru-RU")}</span>
            </div>
          </div>
        ) : <ClassicSummary progress={progress} />}

        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[color:var(--accent-ink)]">Лучшие забеги</h2>
          <div className="h-0.5 flex-1 rounded bg-[color:var(--line)]" />
          <span className="text-xs font-bold text-[color:var(--ink-2)]">
            {hard ? `Топ-${HARD_RUN_LIMIT}` : `${levelsDone(progress)}/${TOTAL_LEVELS}`}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[color:var(--line)] p-6 text-center text-sm font-bold text-[color:var(--ink-3)]">
            {hard ? "Пока нет результатов" : "Пока пусто — пройди первый уровень!"}
          </div>
        ) : (
          <ol className="flex flex-col gap-1.5" aria-label="Лучшие забеги">
            {rows.map((b, i) => (
              <li
                key={i}
                className="flex items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] px-3 py-2 max-[359px]:gap-2"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-extrabold ${i >= 99 ? "text-sm" : ""} ${
                    i === 0
                      ? "border-2 border-[#FFD92E] bg-[#6B4A35] text-[#FFE95C] shadow-[0_0_0_2px_rgba(255,217,46,0.22),0_2px_6px_rgba(0,0,0,0.28)]"
                      : i < 3
                        ? "bg-[color:var(--star-off)] text-[color:var(--ink)]"
                        : "bg-[color:var(--locked-bg)] text-[color:var(--ink-2)]"
                  }`}
                  style={i === 0 ? { textShadow: "0 0 7px rgba(255,217,46,0.65)" } : undefined}
                >
                  {i + 1}
                </div>
                <div className="flex-1 leading-tight">
                  <div className="font-extrabold text-[color:var(--ink)]">Уровень {b.level}</div>
                  <div className="flex items-center gap-1 text-xs font-bold text-[color:var(--ink-2)] tabular-nums">
                    {"timeMs" in b ? <><Timer size={13} />{finishTime(b.timeMs)}</> : `${b.moves} ходов`}
                  </div>
                </div>
                {!hard && (
                  <div className="flex gap-0.5">
                    {[0, 1, 2].map((s) => (
                      <Star
                        key={s}
                        size={12}
                        className={s < b.stars ? "fill-[#ffd75e] text-[#d9a020]" : "fill-[color:var(--star-off)] text-[color:var(--star-off)]"}
                      />
                    ))}
                  </div>
                )}
                <div className="w-14 text-right font-extrabold text-[color:var(--accent-ink)] tabular-nums">{b.score}</div>
              </li>
            ))}
          </ol>
        )}

        {!hard && <ResetProgress onReset={onReset} />}
      </div>
    </div>
  );
}
