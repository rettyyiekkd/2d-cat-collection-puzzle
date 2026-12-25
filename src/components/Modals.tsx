import { ReactNode, useEffect, useState } from "react";
import { Coins, Home, Hourglass, LayoutGrid, RotateCcw, Shuffle, Sparkles, Star, Timer, Trophy, Undo2, X } from "lucide-react";
import { snd } from "../audio/sound";
import { finishTime, type Deadline } from "../game/hard";
import type { HardWinResult } from "../store/progress";
import Cat from "./Cat";

export interface WinInfo {
  stars: number;
  score: number;
  coins: number;
  isRecord: boolean;
  moves: number;
  par: number;
  holidayUnlocked?: boolean;
}

function ModalShell({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <div
      className="anim-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-[color:var(--overlay)] p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="anim-modal max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl border-4 border-[color:var(--modal-edge)] bg-[color:var(--surface-hi)] p-5 shadow-2xl"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function BigButton({
  children,
  onClick,
  color = "rose",
}: {
  children: ReactNode;
  onClick: () => void;
  color?: "rose" | "mint" | "sky" | "cream";
}) {
  const styles = {
    rose: "border-[#d96b85] bg-[#ff8fa3] text-white",
    mint: "border-[#57b392] bg-[#7fd8be] text-white",
    sky: "border-[#5e9fd4] bg-[#7ec4f2] text-white",
    cream: "border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]",
  }[color];
  return (
    <button
      onClick={() => {
        snd.click();
        onClick();
      }}
      className={`btn-press flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 py-3 text-lg font-extrabold ${styles}`}
    >
      {children}
    </button>
  );
}

export function Stars({ n, size = 34 }: { n: number; size?: number }) {
  return (
    <div className="flex items-center justify-center gap-1">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="anim-pop"
          style={{ animationDelay: `${0.15 + i * 0.18}s` }}
        >
          <Star
            size={size}
            strokeWidth={1.8}
            className={i < n ? "fill-[#ffd75e] text-[#d9a020] drop-shadow" : "fill-[color:var(--star-off)] text-[color:var(--ink-3)]"}
            style={{ animation: `star-pop 0.45s ${0.15 + i * 0.18}s cubic-bezier(.34,1.56,.64,1) both` }}
          />
        </div>
      ))}
    </div>
  );
}

export function WinModal({
  info,
  hasNext,
  onNext,
  onReplay,
  onLevels,
  onMenu,
  onHolidaySettings,
}: {
  info: WinInfo | HardWinResult;
  hasNext: boolean;
  onNext: () => void;
  onReplay: () => void;
  onLevels: () => void;
  onMenu: () => void;
  onHolidaySettings?: () => void;
}) {
  const hard = "timeMs" in info;
  const holidayUnlocked = !hard && info.holidayUnlocked;
  const [showHoliday, setShowHoliday] = useState(false);
  useEffect(() => {
    setShowHoliday(false);
    if (!holidayUnlocked) return;
    // The result/record is always shown first. The reward appears below it.
    const timer = setTimeout(() => setShowHoliday(true), 1150);
    return () => clearTimeout(timer);
  }, [holidayUnlocked]);

  return (
    <ModalShell>
      <div className="mb-1 text-center text-2xl font-extrabold text-[color:var(--ink)] min-[370px]:text-3xl">Уровень пройден!</div>
      <div className="mb-3 text-center text-sm font-bold text-[color:var(--ink-2)]">Все котики в коробках</div>
      <Stars n={info.stars} />
      {hard ? (
        <div className="my-4 text-center font-extrabold">
          <div className="flex items-center justify-center gap-2 text-[34px] leading-tight tabular-nums" aria-label="Время">
            <Timer size={28} />{finishTime(info.timeMs)}
          </div>
          <div className="mt-2 flex items-center justify-center gap-5 text-lg">
            <span className="flex items-center gap-1"><Trophy size={18} color="#d9a020" />{info.score}</span>
            <span className="flex items-center gap-1 text-[color:var(--coin-ink)]"><Coins size={18} color="#d9a020" />+{info.coins}</span>
          </div>
        </div>
      ) : (
        <div className="my-4 flex items-stretch justify-center gap-3">
          <div className="flex-1 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] p-3 text-center">
            <div className="text-xs font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Ходы</div>
            <div className="text-2xl font-extrabold text-[color:var(--ink)]">{info.moves}</div>
          </div>
          <div className="flex-1 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] p-3 text-center">
            <div className="text-xs font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Очки</div>
            <div className="text-2xl font-extrabold text-[color:var(--ink)]">{info.score}</div>
          </div>
          <div className="flex-1 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] p-3 text-center">
            <div className="text-xs font-bold uppercase tracking-wide text-[color:var(--ink-2)]">Монеты</div>
            <div className="flex items-center justify-center gap-1 text-2xl font-extrabold text-[#d9a020]">
              <Coins size={20} />+{info.coins}
            </div>
          </div>
        </div>
      )}
      {info.isRecord && (
        <div className="anim-pop mx-auto mb-3 w-fit rounded-full bg-[#ffd75e] px-4 py-1 text-sm font-extrabold text-[#805b18]">
          Новый рекорд!
        </div>
      )}
      {showHoliday && (
        <div className="anim-pop mb-3 flex items-center gap-2 rounded-2xl border-2 border-[#ff8fa3] bg-[color:var(--surface)] p-3" role="status" aria-live="polite">
          <Sparkles size={23} className="shrink-0 text-[#d96b85]" />
          <div className="flex-1 leading-tight">
            <div className="text-sm font-extrabold text-[color:var(--ink)]">Новогоднее меню открыто!</div>
            <div className="text-xs font-bold text-[color:var(--ink-2)]">Гирлянды и праздничная коробка уже в настройках</div>
          </div>
          {onHolidaySettings && (
            <button
              onClick={() => { snd.click(); onHolidaySettings(); }}
              className="btn-press shrink-0 rounded-xl border-b-4 border-[#d96b85] bg-[#ff8fa3] px-2.5 py-2 text-xs font-extrabold text-white"
            >
              Посмотреть
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2">
        {hard ? (
          <BigButton onClick={onNext}><Shuffle size={19} />Другой уровень</BigButton>
        ) : hasNext ? (
          <BigButton color="rose" onClick={onNext}>
            Дальше →
          </BigButton>
        ) : (
          <BigButton onClick={onMenu}><Home size={20} />В меню</BigButton>
        )}
        <div className="flex gap-2">
          <BigButton color="cream" onClick={onReplay}>
            <RotateCcw size={20} /> Заново
          </BigButton>
          {hard ? (
            <BigButton color="cream" onClick={onMenu}><Home size={20} />В меню</BigButton>
          ) : (
            <BigButton color="cream" onClick={onLevels}><LayoutGrid size={20} />Уровни</BigButton>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export function TimeoutModal({ deadline, onRestart, onNext, onMenu }: {
  deadline: Deadline;
  onRestart: () => void;
  onNext: () => void;
  onMenu: () => void;
}) {
  return (
    <ModalShell>
      <div className="mb-2 flex justify-center">
        {deadline.cat ? <Cat color={deadline.cat.color} size={84} /> : <Hourglass size={58} className="my-3 text-[#d96b85]" />}
      </div>
      <h2 className="mb-5 text-center text-2xl font-extrabold">{deadline.cat ? "Котик не дождался!" : "Время вышло!"}</h2>
      <div className="flex flex-col gap-2">
        <BigButton onClick={onRestart}><RotateCcw size={20} />Заново</BigButton>
        <BigButton color="cream" onClick={onNext}><Shuffle size={20} />Другой уровень</BigButton>
        <BigButton color="cream" onClick={onMenu}><Home size={20} />В меню</BigButton>
      </div>
    </ModalShell>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onLevels,
  onMenu,
  onShuffle,
}: {
  onResume: () => void;
  onRestart: () => void;
  onLevels: () => void;
  onMenu: () => void;
  onShuffle?: () => void;
}) {
  return (
    <ModalShell onClose={onResume}>
      <div className="mb-4 text-center text-3xl font-extrabold text-[color:var(--ink)]">Пауза</div>
      <div className="flex flex-col gap-2">
        <BigButton color="rose" onClick={onResume}>
          Продолжить
        </BigButton>
        <BigButton color="cream" onClick={onRestart}>
          <RotateCcw size={20} /> Начать заново
        </BigButton>
        {onShuffle ? (
          <BigButton color="cream" onClick={onShuffle}><Shuffle size={20} />Другой уровень</BigButton>
        ) : (
          <BigButton color="cream" onClick={onLevels}><LayoutGrid size={20} />Все уровни</BigButton>
        )}
        <BigButton color="cream" onClick={onMenu}>
          <Home size={20} /> В меню
        </BigButton>
      </div>
    </ModalShell>
  );
}

export function StuckModal({
  hard,
  canUndo,
  onUndo,
  onRestart,
  onClose,
}: {
  hard: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell onClose={onClose}>
      <div className="mb-1 text-center text-3xl font-extrabold text-[color:var(--ink)]">Котики в тупике!</div>
      {!hard && <p className="mb-4 text-center text-sm font-bold leading-snug text-[color:var(--ink-2)]">
        Больше некуда ходить. Отмени ход, начни заново — или спаси ситуацию шариком!
      </p>}
      <div className="flex flex-col gap-2">
        {canUndo && (
          <BigButton color="sky" onClick={onUndo}>
            <Undo2 size={20} /> Отменить ход
          </BigButton>
        )}
        <BigButton color="rose" onClick={onRestart}>
          <RotateCcw size={20} /> Заново
        </BigButton>
        <BigButton color="cream" onClick={onClose}>
          <X size={20} /> Продолжить
        </BigButton>
      </div>
    </ModalShell>
  );
}
