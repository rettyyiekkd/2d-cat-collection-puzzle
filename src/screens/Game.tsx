import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  Eraser,
  Flame,
  Pause,
  Rocket,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  Coins,
} from "lucide-react";
import { Cell, Dir, GBox, GameState, LevelDef, PowerKind, PRICES } from "../game/types";
import {
  boxCenter,
  cellsOfBox,
  cloneState,
  initState,
  isStuck,
  movePiece,
  piecesIn,
  useBalloon,
  useEraser,
  useRocket,
  boundsOf,
} from "../game/engine";
import { MoveEvents, PowerEvents } from "../game/types";
import { firstDeadline, type Deadline } from "../game/hard";
import { useHardTimer } from "./useHardTimer";
import { familyFor } from "../game/palette";
import { snd } from "../audio/sound";
import Cat, { BalloonSvg, CatFace } from "../components/Cat";
import BoxView, { BOX_PALETTES } from "../components/BoxView";
import Terrain from "../components/Terrain";
import { CatTimer, MovableBlock, RoundTimer } from "../components/HardMode";
import { TOTAL_LEVELS } from "../game/levels";
import Particles, { ParticlesApi } from "../components/Particles";
import { PauseModal, StuckModal, TimeoutModal, WinModal, WinInfo } from "../components/Modals";
import { starLimits, type HardWinResult } from "../store/progress";

/* ---------- ghost animations ---------- */

interface Flight {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: number;
  delay: number;
  duration: number;
  size: number;
  spin: number;
}

interface BalloonFx {
  id: number;
  x: number;
  y: number;
  color: number;
  size: number;
}

interface CoinFx {
  id: number;
  fromX: number;
  fromY: number;
}

interface BoxGhost {
  id: number;
  box: GBox;
}

let gid = 1;

/** Brief pop-out animation of a completed box. */
function BoxGhostView({ g, cell }: { g: BoxGhost; cell: number }) {
  const bd = boundsOf(g.box);
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: (bd.x - g.box.x) * cell,
        top: (bd.y - g.box.y) * cell,
        width: bd.w * cell,
        height: bd.h * cell,
        transform: `translate(${g.box.x * cell}px, ${g.box.y * cell}px)`,
        zIndex: 35,
        animation: "box-out 0.38s cubic-bezier(.3,.7,.4,1) forwards",
      }}
    >
      <BoxView box={g.box} cell={cell} />
      <style>{`@keyframes box-out { 0% { opacity: 1; scale: 1; rotate: 0deg; } 60% { opacity: 1; scale: 1.12; rotate: 3deg; } 100% { opacity: 0; scale: 0.4; rotate: 10deg; } }`}</style>
    </div>
  );
}

function FlightGhost({ f, onDone }: { f: Flight; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const midX = (f.fromX + f.toX) / 2;
    const midY = Math.min(f.fromY, f.toY) - 64;
    const anim = el.animate(
      [
        { transform: `translate(${f.fromX}px, ${f.fromY}px) scale(1) rotate(0deg)`, offset: 0 },
        { transform: `translate(${midX}px, ${midY}px) scale(0.92) rotate(${f.spin / 2}deg)`, offset: 0.55 },
        { transform: `translate(${f.toX}px, ${f.toY}px) scale(0.15) rotate(${f.spin}deg)`, offset: 1 },
      ],
      { duration: f.duration, delay: f.delay, easing: "cubic-bezier(.35,.7,.35,1)", fill: "forwards" }
    );
    anim.onfinish = () => onDone(f.id);
    return () => {
      anim.onfinish = null;
      anim.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-[60]"
      style={{ width: f.size, height: f.size, marginLeft: -f.size / 2, marginTop: -f.size / 2 }}
    >
      <Cat color={f.color} />
    </div>
  );
}

interface RocketFlight {
  x: number;
  y: number;
  dueAt: number;
  land: (elapsedMs: number) => void;
}

/** A rocket streaking in from below to the cell it hits. */
function RocketGhost({ r, size, paused }: { r: RocketFlight; size: number; paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const anim = el.animate(
      [
        { transform: `translate(${r.x - 150}px, ${r.y + 320}px) scale(0.9)`, opacity: 0, offset: 0 },
        { transform: `translate(${r.x - 120}px, ${r.y + 250}px) scale(1)`, opacity: 1, offset: 0.1 },
        { transform: `translate(${r.x}px, ${r.y}px) scale(1.2)`, opacity: 1, offset: 1 },
      ],
      { duration: 500, easing: "cubic-bezier(.45,0,.85,.55)", fill: "forwards" }
    );
    animation.current = anim;
    return () => anim.cancel();
  }, [r]);
  useEffect(() => {
    if (paused) animation.current?.pause();
    else if (animation.current?.playState === "paused") animation.current.play();
  }, [paused]);
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-[62]"
      style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
    >
      <Rocket size={size} strokeWidth={2.2} className="text-[#d96b85]" fill="#FFD9E2" />
    </div>
  );
}

function BalloonGhost({ b, onDone }: { b: BalloonFx; onDone: (id: number) => void }) {
  useEffect(() => {
    const t = setTimeout(() => onDone(b.id), 1600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      className="pointer-events-none fixed left-0 top-0 z-[60] flex flex-col items-center"
      style={{
        width: b.size,
        marginLeft: b.x - b.size / 2,
        marginTop: b.y - b.size * 1.5,
        animation: "balloon-rise 1.55s ease-in forwards",
      }}
    >
      <BalloonSvg size={b.size * 0.75} />
      <div style={{ width: b.size * 0.8, height: b.size * 0.8, marginTop: -b.size * 0.08 }}>
        <Cat color={b.color} />
      </div>
    </div>
  );
}

function CoinGhost({ c, target, onDone }: { c: CoinFx; target: { x: number; y: number }; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const anim = el.animate(
      [
        { transform: `translate(${c.fromX}px, ${c.fromY}px) scale(0.6)`, opacity: 0, offset: 0 },
        { transform: `translate(${c.fromX}px, ${c.fromY - 50}px) scale(1.15)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${target.x}px, ${target.y}px) scale(0.5)`, opacity: 0.9, offset: 1 },
      ],
      { duration: 700, easing: "cubic-bezier(.4,.6,.4,1)", fill: "forwards" }
    );
    anim.onfinish = () => onDone(c.id);
    return () => {
      anim.onfinish = null;
      anim.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-[65] flex items-center justify-center rounded-full"
      style={{
        width: 26,
        height: 26,
        marginLeft: -13,
        marginTop: -13,
        background: "radial-gradient(circle at 35% 30%, #FFE98A, #F2B73C)",
        border: "2px solid #B8860B",
        color: "#8a6508",
        fontSize: 14,
        fontWeight: 800,
      }}
    >
      ★
    </div>
  );
}

/* ---------- main component ---------- */

export interface GameProps {
  levelIndex: number;
  level: LevelDef;
  coins: number;
  inv: Record<PowerKind, number>;
  muted: boolean;
  onExit: () => void;
  onLevels: () => void;
  onSettings: () => void;
  onNext: () => void;
  onReplay: () => void;
  onWin: (moves: number, par: number) => WinInfo;
  onHardWin: (timeMs: number, limitMs: number) => HardWinResult;
  addCoins: (n: number) => void;
  buy: (kind: PowerKind, price: number) => boolean;
  consume: (kind: PowerKind) => void;
  toggleMute: () => void;
}

type ModalKind = null | "pause" | "stuck" | "win";

export default function Game(props: GameProps) {
  const { level, levelIndex } = props;
  const { hard } = level;
  const [state, setState] = useState<GameState>(() => initState(level));
  const [modal, setModal] = useState<ModalKind>(null);
  const [armed, setArmed] = useState<PowerKind | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [balloons, setBalloons] = useState<BalloonFx[]>([]);
  const [coinsFx, setCoinsFx] = useState<CoinFx[]>([]);
  const [boxGhosts, setBoxGhosts] = useState<BoxGhost[]>([]);
  const [rocket, setRocket] = useState<RocketFlight | null>(null);
  const [winInfo, setWinInfo] = useState<WinInfo | HardWinResult | null>(null);
  const [expired, setExpired] = useState<Deadline | null>(null);
  const [cell, setCell] = useState(48);

  const stateRef = useRef(state);
  stateRef.current = state;
  const historyRef = useRef<GameState[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const pieceEls = useRef(new Map<number, HTMLDivElement>());
  const particlesRef = useRef<ParticlesApi>(null);
  const dragRef = useRef<{
    pieceId: number;
    pointerId: number;
    lastX: number;
    lastY: number;
    bumpAt: number;
  } | null>(null);
  const lastMoveAt = useRef(0);
  const winProcessed = useRef(false);
  const effectTimers = useRef(new Set<number>());
  const busyRef = useRef(false);

  useEffect(() => {
    snd.muted = props.muted;
  }, [props.muted]);

  // Fast retries must not inherit delayed sounds or popups from a previous run.
  const later = useCallback((action: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      effectTimers.current.delete(id);
      action();
    }, delay);
    effectTimers.current.add(id);
  }, []);
  useEffect(() => {
    const timers = effectTimers.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  /* expire box ghosts after their pop-out animation */
  useEffect(() => {
    if (!boxGhosts.length) return;
    const t = setTimeout(() => setBoxGhosts((gs) => gs.slice(1)), 420);
    return () => clearTimeout(t);
  }, [boxGhosts]);

  /* responsive cell size */
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const compute = () => {
      const r = el.getBoundingClientRect();
      const c = Math.floor(Math.min((r.width - 28) / level.w, (r.height - 8) / level.h));
      setCell(Math.max(26, c));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [level.w, level.h]);

  /** Wordless "no": the button shakes (nothing to undo, not enough coins). */
  const refuse = useCallback((el: HTMLElement) => {
    snd.blocked();
    el.animate(
      [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 320, easing: "ease-out" }
    );
  }, []);

  const shakeBoard = useCallback((power = 1) => {
    const el = boardRef.current;
    if (!el) return;
    const p = 7 * power;
    el.animate(
      [
        { transform: "translate(0,0)" },
        { transform: `translate(${-p}px, ${p * 0.4}px)` },
        { transform: `translate(${p * 0.8}px, ${-p * 0.3}px)` },
        { transform: `translate(${-p * 0.5}px, ${-p * 0.2}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: 320, easing: "ease-out" }
    );
  }, []);

  const pause = useCallback(() => {
    dragRef.current = null;
    setModal("pause");
  }, []);

  const expire = useCallback((deadline: Deadline) => {
    if (stateRef.current.status !== "playing") return;
    stateRef.current = { ...stateRef.current, status: "lost" };
    setState(stateRef.current);
    dragRef.current = null;
    busyRef.current = false;
    setRocket(null);
    setArmed(null);
    setExpired(deadline);
    shakeBoard(0.6);
    snd.blocked(0.25);
  }, [shakeBoard]);

  const running = !!hard && modal === null && state.status === "playing";
  const { seconds, sample, clock } = useHardTimer(stateRef, running, expire, pause);

  // Rocket impacts happen in play time, including after a pause, never after expiry.
  useEffect(() => {
    if (!rocket || modal !== null) return;
    const timer = window.setTimeout(() => {
      const ms = sample();
      if (ms === null) return;
      busyRef.current = false;
      setRocket(null);
      rocket.land(ms);
    }, Math.max(0, rocket.dueAt - clock.elapsed()));
    return () => window.clearTimeout(timer);
  }, [rocket, modal, clock, sample]);

  const bumpPiece = useCallback((id: number, dir: Dir) => {
    const el = pieceEls.current.get(id);
    const face = el?.firstElementChild;
    if (!face) return;
    face.animate(
      [
        { transform: "translate(0,0)" },
        { transform: `translate(${dir.x * 7}px, ${dir.y * 7}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: 160, easing: "ease-out" }
    );
  }, []);

  const toScreen = useCallback(
    (gx: number, gy: number) => {
      const r = boardRef.current?.getBoundingClientRect();
      return { x: (r?.left ?? 0) + (gx + 0.5) * cell, y: (r?.top ?? 0) + (gy + 0.5) * cell };
    },
    [cell]
  );

  const spawnCollectFx = useCallback(
    (ev: { collected: MoveEvents["collected"]; completed: GBox | null }, fast = false) => {
      ev.collected.forEach((c, i) => {
        const from = toScreen(c.cat.x, c.cat.y);
        const to = toScreen(c.to.x, c.to.y);
        const id = gid++;
        setFlights((fs) => [
          ...fs,
          {
            id,
            fromX: from.x,
            fromY: from.y,
            toX: to.x,
            toY: to.y,
            color: c.cat.color,
            delay: i * (fast ? 90 : 70),
            duration: fast ? 340 : 420,
            size: cell * 0.92,
            spin: (Math.random() - 0.5) * 320,
          },
        ]);
        later(() => snd.meow(0.85 + Math.random() * 0.5, 0.9), i * (fast ? 90 : 70) + 120);
        later(() => {
          particlesRef.current?.burst(to.x, to.y, {
            n: 8,
            colors: ["#FF8FA3", "#FFC7D9", "#FFF3E4"],
            shapes: ["circle"],
            speed: 120,
            size: 6,
            gravity: 300,
          });
        }, i * (fast ? 90 : 70) + (fast ? 280 : 360));
      });
      if (ev.completed) {
        const c = boxCenter(ev.completed);
        const s = toScreen(c.x, c.y);
        const pal = BOX_PALETTES[ev.completed.color % BOX_PALETTES.length];
        setBoxGhosts((gs) => [...gs, { id: gid++, box: ev.completed! }]);
        later(() => {
          snd.poof(0.8);
          snd.pop(0.7);
          shakeBoard(1);
          particlesRef.current?.burst(s.x, s.y, {
            n: 24,
            colors: [pal.base, pal.light, "#FFF3E4", "#FFD75E"],
            shapes: ["paw", "star", "circle"],
            speed: 300,
            size: 9,
          });
        }, ev.collected.length ? 300 : 0);
      }
    },
    [cell, later, shakeBoard, toScreen]
  );

  const finishWin = useCallback(
    (s: GameState, elapsedMs: number) => {
      if (winProcessed.current) return;
      winProcessed.current = true;
      setArmed(null);
      const info = s.hard ? props.onHardWin(elapsedMs, s.hard.limitMs) : props.onWin(s.moves, level.par);
      later(() => {
        snd.win();
        particlesRef.current?.confetti();
        setWinInfo(info);
        setModal("win");
      }, 550);
    },
    [later, level.par, props]
  );

  const checkAfter = useCallback(
    (s: GameState, elapsedMs: number) => {
      if (s.status === "won") {
        finishWin(s, elapsedMs);
      } else if (isStuck(s)) {
        later(() => {
          if (!isStuck(stateRef.current)) return;
          snd.blocked();
          setModal((m) => (m === null ? "stuck" : m));
        }, 450);
      }
    },
    [finishWin, later]
  );

  /* ---------- actions ---------- */

  const doMove = useCallback(
    (dir: Dir, pieceId?: number): boolean => {
      const now = performance.now();
      const s = stateRef.current;
      if (busyRef.current || s.status !== "playing" || modal !== null || armed !== null) return false;
      const sel = pieceId ?? s.selectedId;
      const ms = sample();
      if (sel == null || ms === null) return false;
      const res = movePiece(s, sel, dir);
      if (!res.ev.moved) {
        if (now - (dragRef.current?.bumpAt ?? 0) > 140) {
          bumpPiece(sel, dir);
          snd.blocked(0.1);
          if (dragRef.current) dragRef.current.bumpAt = now;
        }
        return false;
      }
      lastMoveAt.current = now;
      historyRef.current.push(cloneState(s));
      if (historyRef.current.length > 300) historyRef.current.shift();
      stateRef.current = res.s;
      setState(res.s);
      snd.slide();
      spawnCollectFx(res.ev);
      checkAfter(res.s, ms);
      return true;
    },
    [armed, bumpPiece, checkAfter, modal, sample, spawnCollectFx]
  );

  const undo = useCallback(() => {
    if (busyRef.current || stateRef.current.status !== "playing") return false;
    const prev = historyRef.current[historyRef.current.length - 1];
    const ms = modal === "stuck" ? clock.elapsed() : sample();
    if (!prev || ms === null || (firstDeadline(prev)?.ms ?? Infinity) <= ms) return false;
    historyRef.current.pop();
    snd.click();
    stateRef.current = prev;
    setState(prev);
    setArmed(null);
    return true;
  }, [clock, modal, sample]);

  const restart = useCallback(() => {
    snd.click();
    props.onReplay();
  }, [props.onReplay]);

  /* ---------- power-ups ---------- */

  const armPower = useCallback(
    (kind: PowerKind, button: HTMLElement) => {
      if (busyRef.current || stateRef.current.status !== "playing" || modal !== null || sample() === null) return;
      if (armed === kind) {
        setArmed(null);
        snd.click();
        return;
      }
      if (kind === "balloon" && stateRef.current.cats.every((c) => c.deadlineMs != null)) {
        refuse(button);
        return;
      }
      if (props.inv[kind] > 0) {
        setArmed(kind);
        snd.click();
      } else if (props.buy(kind, PRICES[kind])) {
        snd.coin();
        setArmed(kind);
      } else {
        refuse(button);
      }
    },
    [armed, modal, props, refuse, sample]
  );

  const applyPowerEvents = useCallback(
    (ev: PowerEvents, kind: PowerKind) => {
      if (kind === "balloon" && ev.balloonCat) {
        const from = toScreen(ev.balloonCat.x, ev.balloonCat.y);
        setBalloons((bs) => [
          ...bs,
          { id: gid++, x: from.x, y: from.y, color: ev.balloonCat!.color, size: cell * 0.95 },
        ]);
        snd.balloon();
        snd.meow(1.3, 0.7);
        if (ev.completed) spawnCollectFx(ev);
      }
      if (kind === "eraser") {
        snd.eraserZap();
        spawnCollectFx(ev, true);
      }
      if (kind === "rocket" && ev.rocket) {
        const at = toScreen(ev.rocket.cell.x, ev.rocket.cell.y);
        shakeBoard(1.8);
        particlesRef.current?.burst(at.x, at.y, {
          n: 32,
          colors: ["#FFB25E", "#FF8FA3", "#FFD75E", "#FFF3E4"],
          shapes: ["star", "circle", "rect"],
          speed: 360,
          size: 10,
        });
        ev.rocket.vanished.forEach((v) => setBoxGhosts((gs) => [...gs, { id: gid++, box: v }]));
        spawnCollectFx(ev, true);
      }
    },
    [cell, shakeBoard, spawnCollectFx, toScreen]
  );

  const usePowerOn = useCallback(
    (kind: PowerKind, target: { catId?: number; boxId?: number; cell?: Cell }) => {
      const s = stateRef.current;
      const ms = sample();
      if (s.status !== "playing" || ms === null) return;
      historyRef.current.push(cloneState(s));
      let res: { s: GameState; ev: PowerEvents } | null = null;
      if (kind === "balloon" && target.catId != null) res = useBalloon(s, target.catId);
      if (kind === "eraser" && target.boxId != null) res = useEraser(s, target.boxId);
      if (kind === "rocket" && target.boxId != null)
        res = useRocket(s, target.boxId, target.cell ?? { x: 0, y: 0 });
      if (!res || res.s === s) {
        historyRef.current.pop();
        return;
      }
      props.consume(kind);
      setArmed(null);
      const result = res;
      const commit = (elapsedMs: number) => {
        stateRef.current = result.s;
        setState(result.s);
        applyPowerEvents(result.ev, kind);
        checkAfter(result.s, elapsedMs);
      };
      if (kind === "rocket" && result.ev.rocket) {
        // let the rocket fly in first, then change the board
        busyRef.current = true;
        const hit = toScreen(result.ev.rocket.cell.x, result.ev.rocket.cell.y);
        setRocket({ ...hit, dueAt: ms + 520, land: commit });
        snd.rocket();
        [0.35, 0.55, 0.75].forEach((f, i) =>
          later(() => {
            particlesRef.current?.burst(hit.x - 150 * (1 - f), hit.y + 320 * (1 - f), {
              n: 6, colors: ["#FFB25E", "#FFD75E", "#FFF3E4"], shapes: ["circle"], speed: 70, size: 7, gravity: 120,
            });
          }, 500 * f + i)
        );
      } else {
        commit(ms);
      }
    },
    [applyPowerEvents, checkAfter, later, props, sample, toScreen]
  );

  /* ---------- pointer input ---------- */

  const cellFromEvent = useCallback(
    (clientX: number, clientY: number): Cell | null => {
      const r = boardRef.current?.getBoundingClientRect();
      if (!r) return null;
      const x = Math.floor((clientX - r.left) / cell);
      const y = Math.floor((clientY - r.top) / cell);
      if (x < 0 || y < 0 || x >= level.w || y >= level.h) return null;
      return { x, y };
    },
    [cell, level.h, level.w]
  );

  const boxAtCell = useCallback((c: Cell): GBox | null => {
    const s = stateRef.current;
    for (const b of s.boxes) {
      for (const bc of cellsOfBox(b)) {
        if (bc.x === c.x && bc.y === c.y) return b;
      }
    }
    return null;
  }, []);

  const catAtCell = useCallback((c: Cell) => {
    return stateRef.current.cats.find((cat) => cat.x === c.x && cat.y === c.y) ?? null;
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!e.isPrimary || busyRef.current || modal !== null || stateRef.current.status !== "playing" || sample() === null) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const c = cellFromEvent(e.clientX, e.clientY);
      if (!c) return;
      if (armed) {
        if (armed === "balloon") {
          const cat = catAtCell(c);
          if (cat) usePowerOn("balloon", { catId: cat.id });
        } else {
          const box = boxAtCell(c);
          if (box) usePowerOn(armed, { boxId: box.id, cell: c });
        }
        return;
      }
      const s = stateRef.current;
      const piece = boxAtCell(c) ?? s.hard?.blocks.find((block) => block.x === c.x && block.y === c.y);
      const pieceId = piece?.id ?? s.selectedId;
      if (pieceId == null) return;
      if (s.selectedId !== pieceId) {
        const selected = { ...s, selectedId: pieceId };
        stateRef.current = selected;
        setState(selected);
        snd.select();
      }
      dragRef.current = {
        pieceId,
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        bumpAt: 0,
      };
    },
    [armed, boxAtCell, catAtCell, cellFromEvent, modal, sample, usePowerOn]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || drag.pieceId !== stateRef.current.selectedId) return;
      const threshold = cell * 0.56;
      let guard = 0;
      while (guard++ < 8) {
        const rx = e.clientX - drag.lastX;
        const ry = e.clientY - drag.lastY;
        if (Math.abs(rx) < threshold && Math.abs(ry) < threshold) break;
        const horizontal = Math.abs(rx) >= Math.abs(ry);
        const dir: Dir = horizontal ? { x: Math.sign(rx), y: 0 } : { x: 0, y: Math.sign(ry) };
        if (doMove(dir, drag.pieceId)) {
          drag.lastX += dir.x * cell;
          drag.lastY += dir.y * cell;
          if (stateRef.current.selectedId !== drag.pieceId) {
            dragRef.current = null; // box completed mid-drag
            break;
          }
        } else {
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
          break;
        }
      }
    },
    [cell, doMove]
  );

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (e.pointerId === dragRef.current?.pointerId) dragRef.current = null;
  }, []);

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        restart();
        return;
      }
      if (stateRef.current.status !== "playing") return;
      if (e.key === "Escape") {
        if (modal) setModal(null);
        else if (armed) setArmed(null);
        else if (sample() !== null) pause();
        return;
      }
      if (modal || busyRef.current) return;
      const s = stateRef.current;
      const keyDirs: Record<string, Dir> = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
        w: { x: 0, y: -1 },
        s: { x: 0, y: 1 },
        a: { x: -1, y: 0 },
        d: { x: 1, y: 0 },
        ц: { x: 0, y: -1 },
        ы: { x: 0, y: 1 },
        ф: { x: -1, y: 0 },
        в: { x: 1, y: 0 },
      };
      const dir = keyDirs[e.key.toLowerCase()] ?? keyDirs[e.key];
      if (dir) {
        e.preventDefault();
        if (!e.repeat || performance.now() - lastMoveAt.current >= 80) doMove(dir);
        return;
      }
      if (e.key === "Tab" || e.key === " ") {
        e.preventDefault();
        const pieces = piecesIn(s);
        if (pieces.length > 1) {
          const idx = pieces.findIndex((b) => b.id === s.selectedId);
          const next = pieces[(idx + (e.shiftKey ? -1 : 1) + pieces.length) % pieces.length];
          const selected = { ...s, selectedId: next.id };
          stateRef.current = selected;
          setState(selected);
          snd.select();
        }
        return;
      }
      if (e.key === "z" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undo();
        return;
      }
      if (e.code === "KeyU") undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [armed, doMove, modal, pause, restart, sample, undo]);

  /* ---------- render helpers ---------- */

  const coinTarget = useMemo(() => {
    const r = document.getElementById("hud-coins")?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 40, y: 40 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coinsFx.length]);

  const boardW = level.w * cell;
  const boardH = level.h * cell;
  const selectedBox = state.boxes.find((box) => box.id === state.selectedId);
  const overlayOpen = modal !== null || !!expired;
  const registerPiece = (id: number, el: HTMLDivElement | null) => {
    if (el) pieceEls.current.set(id, el);
    else pieceEls.current.delete(id);
  };

  const powerBtn = (kind: PowerKind, icon: React.ReactNode, label: string) => {
    const count = props.inv[kind];
    const isArmed = armed === kind;
    return (
      <button
        key={kind}
        onClick={(e) => armPower(kind, e.currentTarget)}
        className={`btn-press relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 transition-colors min-[380px]:h-14 min-[380px]:w-14 sm:h-16 sm:w-16 ${
          isArmed
            ? "border-[color:var(--power-active-edge)] bg-[color:var(--power-active-bg)] text-[color:var(--power-active-ink)]"
            : "border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)]"
        }`}
        style={{
          boxShadow: isArmed
            ? "0 0 0 4px var(--power-active-ring), 0 4px 10px var(--shadow)"
            : "0 3px 6px var(--shadow)",
        }}
        aria-label={hard ? label.split(" ")[0] : label}
        title={hard ? undefined : label}
        aria-pressed={isArmed}
      >
        <span
          className="flex items-center justify-center"
          style={{
            color: isArmed ? "var(--power-active-ink)" : "var(--ink)",
            filter: isArmed
              ? "drop-shadow(0 0 3px var(--power-active-ring)) drop-shadow(0 1px 0 rgba(255,255,255,0.4))"
              : undefined,
          }}
        >
          {icon}
        </span>
        <span
          className={`absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-extrabold ${
            count > 0 ? "bg-[#7fd8be] text-white" : "bg-[#ffd75e] text-[color:var(--coin-ink)]"
          }`}
          style={{
            border: "2px solid #fff",
            ...(isArmed
              ? {
                  backgroundColor: "var(--power-active-ink)",
                  color: "var(--power-active-bg)",
                  borderColor: "var(--power-active-bg)",
                }
              : {}),
          }}
        >
          {count > 0 ? count : PRICES[kind]}
        </span>
      </button>
    );
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col overflow-hidden" data-mode={hard ? "hard" : "classic"}>
      {/* HUD */}
      <header inert={overlayOpen} className="flex items-center gap-1.5 px-2 pb-1 pt-3 sm:gap-2 sm:px-3">
        <button
          onClick={() => {
            snd.click();
            props.onExit();
          }}
          className="btn-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)] sm:h-10 sm:w-10"
          aria-label="Назад"
        >
          <ArrowLeft size={20} strokeWidth={2.6} />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-start leading-tight">
          <span className="whitespace-nowrap text-base font-extrabold text-[color:var(--ink)] sm:text-lg">Уровень {levelIndex + 1}</span>
          {hard ? (
            <span className="flex items-center gap-0.5 text-xs font-black text-[color:var(--ink-2)]">
              <Flame size={13} strokeWidth={2.4} fill="#ffce74" color="#db653e" />hard mode
            </span>
          ) : (
            <span className="whitespace-nowrap text-[10px] font-bold text-[color:var(--ink-2)] sm:text-xs">
              Ходы: {state.moves} · Котики: {state.cats.length}
            </span>
          )}
        </div>
        <div
          id="hud-coins"
          className="flex shrink-0 items-center gap-1 rounded-full border-2 border-[color:var(--coin-edge)] bg-[color:var(--surface)] px-2 py-1 text-sm font-extrabold text-[color:var(--coin-ink)] sm:px-3"
        >
          <Coins size={16} className="text-[#e0a92e]" />
          {props.coins}
        </div>
        <button
          onClick={() => {
            snd.click();
            props.toggleMute();
          }}
          className="btn-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)] sm:h-10 sm:w-10"
          aria-label="Звук"
        >
          {props.muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
        </button>
        <button
          onClick={() => {
            if (stateRef.current.status !== "playing" || sample() === null) return;
            snd.click();
            pause();
          }}
          className="btn-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)] sm:h-10 sm:w-10"
          aria-label="Пауза"
        >
          <Pause size={19} />
        </button>
      </header>

      {hard ? (
        <RoundTimer seconds={seconds} limitMs={hard.limitMs} running={running} cats={state.cats.length} />
      ) : (
        <div className="flex min-h-8 items-center justify-center gap-1.5 text-sm font-extrabold text-[color:var(--ink-2)]" aria-live="polite">
          {selectedBox ? (
            <>
              <CatFace color={selectedBox.color} size={24} />
              <span>Ищем: <span style={{ color: familyFor(selectedBox.color).line }}>{familyFor(selectedBox.color).name} котики</span></span>
              <span className="ml-1 text-xs text-[color:var(--ink-3)]">· 3★ за {starLimits(level.par).three}</span>
            </>
          ) : <span>Все котики нашли свои коробки!</span>}
        </div>
      )}

      {/* board area */}
      <div ref={areaRef} className="relative flex min-h-0 flex-1 items-center justify-center px-3">
        <div
          ref={boardRef}
          className="board-checker relative touch-none select-none"
          style={{
            width: boardW,
            height: boardH,
            flexShrink: 0,
            borderRadius: Math.max(14, cell * 0.25),
            boxShadow: "inset 0 2px 10px rgba(138,102,71,0.15), 0 4px 14px rgba(138,102,71,0.12)",
            backgroundColor: "var(--field)",
            ["--cell" as string]: cell,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* impassable terrain */}
          <Terrain walls={state.walls} terrain={level.terrain} cell={cell} />

          {state.hard?.blocks.map((block) => (
            <div
              key={block.id}
              data-block-id={block.id}
              aria-label={block.terrain === "snow" ? "Снег" : "Песок"}
              className="absolute left-0 top-0 cursor-grab active:cursor-grabbing"
              ref={(el) => registerPiece(block.id, el)}
              style={{
                width: cell, height: cell,
                transform: `translate(${block.x * cell}px, ${block.y * cell}px)`,
                transition: "transform 0.14s cubic-bezier(.3,.9,.4,1.15)",
                zIndex: state.selectedId === block.id ? 30 : 20,
              }}
            >
              <MovableBlock terrain={block.terrain} cell={cell} selected={state.selectedId === block.id && !armed} />
            </div>
          ))}

          {/* boxes */}
          {state.boxes.map((b) => {
            const bd = boundsOf(b);
            return (
              <div
                key={b.id}
                data-box-id={b.id}
                data-axis={b.axis}
                aria-label={`${familyFor(b.color).name} котики, осталось ${b.need}`}
                ref={(el) => registerPiece(b.id, el)}
                className="absolute"
                style={{
                  left: (bd.x - b.x) * cell,
                  top: (bd.y - b.y) * cell,
                  width: bd.w * cell,
                  height: bd.h * cell,
                  transform: `translate(${b.x * cell}px, ${b.y * cell}px)`,
                  transition: "transform 0.14s cubic-bezier(.3,.9,.4,1.15)",
                  zIndex: b.id === state.selectedId ? 30 : 20,
                }}
              >
                <BoxView
                  box={b}
                  cell={cell}
                  outline={
                    !hard && armed && armed !== "balloon"
                      ? "target"
                      : !armed && b.id === state.selectedId
                        ? "selected"
                        : undefined
                  }
                />
              </div>
            );
          })}

          {/* cats */}
          {state.cats.map((c) => (
            <div
              key={c.id}
              data-cat-id={c.id}
              data-cat-color={c.color}
              className="pointer-events-none absolute"
              style={{
                left: 0,
                top: 0,
                width: cell,
                height: cell,
                transform: `translate(${c.x * cell}px, ${c.y * cell}px)`,
                transition: "transform 0.2s cubic-bezier(.34,1.4,.5,1)",
                zIndex: 25,
                padding: cell * 0.05,
              }}
            >
              <div className="cat-bob h-full w-full" style={{
                animationDelay: `${(c.id % 5) * 0.4}s`,
                translate: c.deadlineMs ? "0 -7%" : undefined,
              }}>
                <Cat color={c.color} delay={(c.id % 4) * 0.9} />
                {!hard && armed === "balloon" && (
                  <div className="ring-pulse absolute inset-0 rounded-full border-4 border-dashed border-[#ff8fa3]" />
                )}
              </div>
              {c.deadlineMs != null && <CatTimer deadlineMs={c.deadlineMs} seconds={seconds} cell={cell} />}
            </div>
          ))}

          {/* completed box ghosts */}
          {boxGhosts.map((g) => (
            <BoxGhostView key={g.id} g={g} cell={cell} />
          ))}

        </div>

      </div>

      {/* bottom bar */}
      <footer inert={overlayOpen} className="flex items-center justify-center gap-1.5 px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 min-[380px]:gap-2.5 sm:gap-3">
        <button
          onClick={(e) => {
            if (!undo()) refuse(e.currentTarget);
          }}
          className="btn-press flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)] min-[380px]:h-14 min-[380px]:w-14 sm:h-16 sm:w-16"
          aria-label="Отменить ход"
          title={hard ? undefined : "Отменить ход (U)"}
        >
          <Undo2 size={24} />
        </button>
        <button
          onClick={restart}
          className="btn-press flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] text-[color:var(--ink)] min-[380px]:h-14 min-[380px]:w-14 sm:h-16 sm:w-16"
          aria-label="Заново"
          title={hard ? undefined : "Заново (R)"}
        >
          <RotateCcw size={24} />
        </button>
        <div className="mx-1 h-10 w-0.5 rounded bg-[color:var(--line)]" />
        {powerBtn("balloon", <BalloonSvg size={26} outline />, "Шарик — уносит котика")}
        {powerBtn("eraser", <Eraser size={26} strokeWidth={2.9} />, "Ластик — наполняет коробку")}
        {powerBtn("rocket", <Rocket size={26} strokeWidth={2.9} />, "Ракета — меняет форму и доставляет часть котиков")}
      </footer>

      {/* ghosts */}
      {flights.map((f) => (
        <FlightGhost key={f.id} f={f} onDone={(id) => setFlights((fs) => fs.filter((x) => x.id !== id))} />
      ))}
      {balloons.map((b) => (
        <BalloonGhost key={b.id} b={b} onDone={(id) => setBalloons((bs) => bs.filter((x) => x.id !== id))} />
      ))}
      {rocket && <RocketGhost r={rocket} size={Math.max(34, cell * 0.9)} paused={modal === "pause"} />}
      {coinsFx.map((c) => (
        <CoinGhost key={c.id} c={c} target={coinTarget} onDone={(id) => setCoinsFx((cs) => cs.filter((x) => x.id !== id))} />
      ))}

      <Particles ref={particlesRef} />

      {/* modals */}
      {modal === "pause" && (
        <PauseModal
          onResume={() => setModal(null)}
          onRestart={props.onReplay}
          onLevels={() => props.onLevels()}
          onMenu={() => props.onExit()}
          onShuffle={hard ? props.onNext : undefined}
        />
      )}
      {modal === "stuck" && (
        <StuckModal
          hard={!!hard}
          canUndo={historyRef.current.length > 0}
          onUndo={() => {
            undo();
            setModal(null);
          }}
          onRestart={props.onReplay}
          onClose={() => setModal(null)}
        />
      )}
      {expired && (
        <TimeoutModal deadline={expired} onRestart={props.onReplay} onNext={props.onNext} onMenu={props.onExit} />
      )}
      {modal === "win" && winInfo && (
        <WinModal
          info={winInfo}
          hasNext={levelIndex + 1 < TOTAL_LEVELS}
          onNext={() => props.onNext()}
          onReplay={() => props.onReplay()}
          onLevels={() => props.onLevels()}
          onMenu={props.onExit}
          onHolidaySettings={() => props.onSettings()}
        />
      )}
    </div>
  );
}
