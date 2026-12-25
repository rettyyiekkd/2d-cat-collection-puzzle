import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { firstDeadline, PlayClock, type Deadline } from "../game/hard";
import type { GameState } from "../game/types";

export function useHardTimer(
  state: RefObject<GameState>,
  running: boolean,
  onExpire: (deadline: Deadline) => void,
  onHide: () => void,
) {
  const [clock] = useState(() => new PlayClock());
  const [seconds, setSeconds] = useState(0);

  // Check at input time, not just on the display tick: even a delayed frame
  // must not let the player collect a cat after its deadline.
  const sample = useCallback((): number | null => {
    const board = state.current;
    if (!board.hard) return 0;
    if (!clock.running) return null;
    const deadline = firstDeadline(board);
    if (!deadline) return null;
    const elapsed = clock.elapsed();
    if (elapsed < deadline.ms) return Math.floor(elapsed);
    clock.pause();
    setSeconds(deadline.ms / 1000);
    onExpire(deadline);
    return null;
  }, [clock, onExpire, state]);

  useLayoutEffect(() => {
    if (!running) return;
    clock.resume();
    let timer: number;
    function tick() {
      const ms = sample();
      if (ms == null) return;
      setSeconds(Math.floor(ms / 1000));
      timer = window.setTimeout(tick, 1000 - (ms % 1000));
    }
    function onVisibilityChange() {
      if (document.hidden && sample() !== null) {
        clock.pause();
        onHide();
      }
    }
    tick();
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clock.pause();
    };
  }, [clock, running, sample, onHide]);

  return { clock, seconds, sample };
}