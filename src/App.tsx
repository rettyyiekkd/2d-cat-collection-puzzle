import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Menu from "./screens/Menu";
import LevelSelect from "./screens/LevelSelect";
import Stats from "./screens/Stats";
import HowTo from "./screens/HowTo";
import Settings from "./screens/Settings";
import Game from "./screens/Game";
import { WinInfo } from "./components/Modals";
import { useProgress, levelsDone } from "./store/progress";
import { getLevel, TOTAL_LEVELS } from "./game/levels";
import { getHardLevel, hasHardMode, randomHardIndex } from "./game/hard";
import { nextLevelIndex } from "./game/holiday";
import { snd } from "./audio/sound";
import { applyTheme } from "./theme";

type Screen = "menu" | "levels" | "game" | "hard" | "stats" | "howto" | "settings";

export default function App() {
  const { progress, completeLevel, completeHardLevel, addCoins, buy, consume, toggleMute, setTheme, setAccent, setMenuStyle, markHolidayMenuSeen, resetAll } =
    useProgress();

  const [screen, setScreen] = useState<Screen>("menu");
  const [returnTo, setReturnTo] = useState<Screen>("menu");
  const [levelIndex, setLevelIndex] = useState(0);
  const [gameKey, setGameKey] = useState(0);
  const lastHard = useRef<number | null>(null);

  useEffect(() => {
    snd.muted = progress.muted;
  }, [progress.muted]);

  useEffect(() => {
    applyTheme(progress.theme, progress.accent);
  }, [progress.theme, progress.accent]);

  const done = levelsDone(progress);
  const allDone = done >= TOTAL_LEVELS;
  const currentLevel = nextLevelIndex(progress.levels, TOTAL_LEVELS);
  const holidayNew = progress.holidayMenuUnlocked && !progress.holidayMenuSeen;
  const hardUnlocked = hasHardMode(progress.levels);
  const hard = screen === "hard";
  const level = useMemo(() => hard ? getHardLevel(levelIndex) : getLevel(levelIndex), [hard, levelIndex]);

  const openLevel = useCallback((idx: number) => {
    setLevelIndex(idx);
    setGameKey((k) => k + 1);
    setScreen("game");
  }, []);

  const startHard = useCallback(() => {
    if (!hardUnlocked) return;
    const idx = randomHardIndex(lastHard.current);
    lastHard.current = idx;
    setLevelIndex(idx);
    setGameKey((k) => k + 1);
    setScreen("hard");
  }, [hardUnlocked]);

  const onWin = useCallback(
    (moves: number, par: number): WinInfo => {
      const res = completeLevel(levelIndex, moves, par);
      return { ...res, moves, par };
    },
    [completeLevel, levelIndex]
  );

  return (
    <div
      className="h-full w-full"
      style={{ background: "radial-gradient(120% 90% at 50% 0%, var(--bg1) 0%, var(--bg1) 40%, var(--bg2) 100%)" }}
    >
      {screen === "menu" && (
        <Menu
          coins={progress.coins}
          muted={progress.muted}
          nextLevel={currentLevel + 1}
          allDone={allDone}
          menuStyle={progress.menuStyle}
          holidayNew={holidayNew}
          onPlay={() => (allDone ? setScreen("levels") : openLevel(currentLevel))}
          onHard={hardUnlocked ? startHard : undefined}
          onLevels={() => setScreen("levels")}
          onStats={() => setScreen("stats")}
          onSettings={() => setScreen("settings")}
          onToggleMute={toggleMute}
        />
      )}

      {screen === "levels" && (
        <LevelSelect
          coins={progress.coins}
          unlocked={progress.unlocked}
          levels={progress.levels}
          current={currentLevel}
          onBack={() => setScreen("menu")}
          onPick={openLevel}
        />
      )}

      {screen === "stats" && (
        <Stats
          progress={progress}
          onBack={() => setScreen("menu")}
          onReset={resetAll}
        />
      )}

      {screen === "settings" && (
        <Settings
          theme={progress.theme}
          accent={progress.accent}
          muted={progress.muted}
          menuStyle={progress.menuStyle}
          holidayUnlocked={progress.holidayMenuUnlocked}
          holidayNew={holidayNew}
          onBack={() => setScreen("menu")}
          onTheme={setTheme}
          onAccent={setAccent}
          onToggleMute={toggleMute}
          onMenuStyle={setMenuStyle}
          onHowTo={() => {
            setReturnTo("settings");
            setScreen("howto");
          }}
        />
      )}

      {screen === "howto" && (
        <HowTo
          onBack={() => {
            setScreen(returnTo);
            setReturnTo("menu");
          }}
        />
      )}

      {(screen === "game" || hard) && (
        <Game
          key={`${levelIndex}-${gameKey}`}
          levelIndex={levelIndex}
          level={level}
          coins={progress.coins}
          inv={progress.inv}
          muted={progress.muted}
          onExit={() => setScreen("menu")}
          onLevels={() => setScreen("levels")}
          onSettings={() => { markHolidayMenuSeen(); setScreen("settings"); }}
          onNext={hard ? startHard : () => {
            if (levelIndex + 1 < TOTAL_LEVELS) openLevel(levelIndex + 1);
            else setScreen("levels");
          }}
          onReplay={() => setGameKey((k) => k + 1)}
          onWin={onWin}
          onHardWin={(timeMs, limitMs) => completeHardLevel(levelIndex, timeMs, limitMs)}
          addCoins={addCoins}
          buy={buy}
          consume={consume}
          toggleMute={toggleMute}
        />
      )}
    </div>
  );
}
