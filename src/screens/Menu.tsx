import { Coins, LayoutGrid, Play, Settings, Trophy, Volume2, VolumeX } from "lucide-react";
import { snd } from "../audio/sound";
import { MenuStyle } from "../game/holiday";
import HolidayGarland from "../components/HolidayMenuArt";
import { LogoArt, PawPrint } from "../components/LogoArt";


const roundBtn =
  "btn-press relative z-20 flex h-10 w-10 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]";

interface MenuProps {
  coins: number;
  muted: boolean;
  /** 1-based number of the level the Play button starts. */
  nextLevel: number;
  allDone: boolean;
  menuStyle: MenuStyle;
  holidayNew?: boolean;
  onPlay: () => void;
  onHard?: () => void;
  onLevels: () => void;
  onStats: () => void;
  onSettings: () => void;
  onToggleMute: () => void;
}

export default function Menu(props: MenuProps) {
  const holiday = props.menuStyle === "holiday";
  return (
    <div
      className="no-scrollbar relative mx-auto flex h-full w-full max-w-md flex-col items-center overflow-y-auto overflow-x-hidden px-6"
      style={{ isolation: "isolate" }}
      data-menu-style={props.menuStyle}
    >
      {holiday && <HolidayGarland />}
      <PawPrint style={{ left: "6%", top: "8%", ["--rot" as string]: "-14deg", animationDuration: "6s" }} />
      <PawPrint style={{ right: "8%", top: "16%", ["--rot" as string]: "18deg", animationDuration: "7s" }} size={34} />
      <PawPrint style={{ left: "10%", bottom: "22%", ["--rot" as string]: "24deg", animationDuration: "8s" }} size={30} />
      <PawPrint style={{ right: "12%", bottom: "12%", ["--rot" as string]: "-20deg", animationDuration: "5.5s" }} size={46} />

      <div className="relative z-20 flex w-full items-center gap-2 pt-4">
        <div className="flex items-center gap-1 rounded-full border-2 border-[color:var(--coin-edge)] bg-[color:var(--surface)] px-3 py-1 font-extrabold text-[color:var(--coin-ink)]">
          <Coins size={16} className="text-[#e0a92e]" /> {props.coins}
        </div>
        <div className="flex-1" />
        <button
          onClick={() => { snd.click(); props.onToggleMute(); }}
          className={roundBtn}
          aria-label="Звук"
        >
          {props.muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
        </button>
        <button
          onClick={() => { snd.click(); props.onSettings(); }}
          className={roundBtn}
          aria-label="Настройки"
        >
          <Settings size={19} />
          {props.holidayNew && <span aria-hidden="true" className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[color:var(--surface)] bg-[#ffd75e]" />}
        </button>
      </div>

      <div className="relative z-10 my-auto flex w-full shrink-0 flex-col items-center py-3">
        <div className="menu-logo w-full max-w-[290px] shrink-0">
          <LogoArt holiday={holiday} />
        </div>
        <h1 className="menu-heading mt-2 text-center text-[42px] font-extrabold leading-[1.02] text-[color:var(--ink)] drop-shadow-sm">
          Котики
          <br />
          <span className="text-[26px] text-[color:var(--accent-ink)]">в коробке</span>
        </h1>
      </div>

      <div className="menu-actions relative z-10 flex w-full shrink-0 flex-col items-center gap-3 pb-9 pt-2">
        <button
          onClick={() => { snd.click(); props.onPlay(); }}
          aria-label={props.allDone ? "Играть" : `Играть, уровень ${props.nextLevel}`}
          className="menu-play btn-press flex h-[68px] w-[190px] items-center justify-center rounded-[22px] border-b-[6px] border-[#d96b85] bg-[#ff8fa3] text-[40px] font-extrabold leading-none text-white shadow-lg"
        >
          {props.allDone ? <Play size={34} strokeWidth={2.8} className="fill-white" /> : props.nextLevel}
        </button>
        {props.onHard && (
          <button
            onClick={() => { snd.click(); props.onHard?.(); }}
            className="menu-hard btn-press flex h-12 w-[166px] items-center justify-center rounded-[17px] border-b-4 border-[#57388c] bg-[#8056bb] text-xl font-black leading-none text-white shadow-sm hover:brightness-105"
          >
            hard mode
          </button>
        )}
        <div className="flex gap-2.5">
          <button
            onClick={() => { snd.click(); props.onLevels(); }}
            className="menu-secondary btn-press flex items-center justify-center gap-1.5 rounded-xl border-b-4 border-[#57b392] bg-[#7fd8be] px-4 py-2 text-sm font-extrabold text-white"
          >
            <LayoutGrid size={17} /> Уровни
          </button>
          <button
            onClick={() => { snd.click(); props.onStats(); }}
            className="menu-secondary btn-press flex items-center justify-center gap-1.5 rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] px-4 py-2 text-sm font-extrabold text-[color:var(--ink)]"
          >
            <Trophy size={17} /> Рекорды
          </button>
        </div>
      </div>
    </div>
  );
}
