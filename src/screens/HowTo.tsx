import { ArrowLeft, Eraser, Move, Rocket } from "lucide-react";
import Cat, { BalloonSvg, CatFace } from "../components/Cat";
import BoxView from "../components/BoxView";
import { boundsOf } from "../game/engine";
import { familyFor } from "../game/palette";
import { Cell } from "../game/types";
import { snd } from "../audio/sound";

const demoBox = "relative flex h-24 w-full items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--field)]";

function Shape({ cells, color, need = 2, cell = 24 }: { cells: Cell[]; color: number; need?: number; cell?: number }) {
  const box = { id: 0, x: 0, y: 0, cells, need, cap: need, color };
  const b = boundsOf(box);
  return (
    <div style={{ width: b.w * cell, height: b.h * cell }}>
      <BoxView box={box} cell={cell} />
    </div>
  );
}

const PLUS: Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }];
const ELL: Cell[] = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }];
const BAR: Cell[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];

function DemoMove() {
  return (
    <div className={demoBox}>
      <div className="absolute top-1/2 w-11 -translate-y-1/2" style={{ animation: "demo-slide 2.2s ease-in-out infinite" }}>
        <Shape cells={[{ x: 0, y: 0 }]} color={0} need={1} cell={44} />
      </div>
      <div className="absolute right-6 top-1/2 w-11 -translate-y-1/2">
        <Cat color={0} />
      </div>
      <style>{`@keyframes demo-slide { 0%,15% { left: 8%; } 55%,100% { left: 62%; } }`}</style>
    </div>
  );
}

function DemoColors() {
  return (
    <div className={demoBox}>
      {[0, 2].map((color) => (
        <div key={color} className="flex items-center gap-1.5">
          <div className="w-11"><Cat color={color} /></div>
          <span className="text-lg font-extrabold text-[color:var(--ink-3)]">=</span>
          <Shape cells={[{ x: 0, y: 0 }]} color={color} need={1} cell={42} />
        </div>
      ))}
    </div>
  );
}

function DemoBlock() {
  return (
    <div className={demoBox}>
      <Shape cells={[{ x: 0, y: 0 }]} color={0} need={1} cell={42} />
      <div className="w-11"><Cat color={3} /></div>
      <div className="w-11"><Cat color={0} /></div>
      <div className="absolute bottom-1 text-[11px] font-bold text-[color:var(--ink-2)]">чужой котик — преграда</div>
    </div>
  );
}

function DemoShapes() {
  return (
    <div className={demoBox}>
      <Shape cells={PLUS} color={1} need={3} />
      <Shape cells={ELL} color={4} need={2} />
      <Shape cells={BAR} color={2} need={2} />
    </div>
  );
}

function DemoRocket() {
  const lit = familyFor(2).box;
  return (
    <div className={demoBox}>
      <div className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-extrabold"
            style={{
              background: i === 1 ? "transparent" : lit.base,
              border: i === 1 ? "2px dashed var(--ink-3)" : `2px solid ${lit.dark}`,
              color: "var(--ink)",
            }}
          >
            {i === 1 ? <Rocket size={18} className="text-[#d96b85]" /> : <CatFace color={2} size={18} />}
          </div>
        ))}
      </div>
      <span className="text-xl font-extrabold text-[color:var(--ink-3)]">→</span>
      <div className="flex items-center gap-3">
        <Shape cells={[{ x: 0, y: 0 }]} color={2} need={1} cell={34} />
        <Shape cells={[{ x: 0, y: 0 }]} color={2} need={1} cell={34} />
      </div>
    </div>
  );
}

function DemoPowers() {
  return (
    <div className={`${demoBox} !gap-6`}>
      <div className="anim-floaty"><BalloonSvg size={34} /></div>
      <div className="anim-floaty" style={{ animationDelay: "0.4s" }}>
        <Eraser size={34} className="text-[#5e9fd4]" />
      </div>
      <div className="anim-floaty" style={{ animationDelay: "0.8s" }}>
        <Rocket size={34} className="text-[#d96b85]" />
      </div>
    </div>
  );
}

export default function HowTo({ onBack }: { onBack: () => void }) {
  const steps = [
    {
      demo: <DemoMove />,
      title: "Двигай коробки",
      text: "Тяни коробку пальцем, свайпай по полю или жми стрелки / WASD. Сами котики не нажимаются — их забирают коробки.",
    },
    {
      demo: <DemoColors />,
      title: "Каждому котику своя коробка",
      text: "На коробке нарисован её котик и сколько таких котиков ещё нужно. Собери всех — коробка исчезнет.",
    },
    {
      demo: <DemoBlock />,
      title: "Чужие котики мешают",
      text: "Коробка не проедет через котика другого цвета. Сначала освободи путь другой коробкой — и помни, что исчезнувшая коробка тоже освобождает место.",
    },
    {
      demo: <DemoShapes />,
      title: "Коробки разной формы",
      text: "Крестик, уголок, змейка… Котика забирает любая клетка коробки, но фигура целиком должна пролезть. Связанные верёвкой части двигаются вместе.",
    },
    {
      demo: <DemoPowers />,
      title: "Активки за монетки",
      text: "Шарик (5) уносит котика, Ластик (8) набирает котиков в коробку. Если активки нет, нажми на её кнопку — она купится за монетки. Монеты дают за уровни, а золотой котик — ещё +2.",
    },
    {
      demo: <DemoRocket />,
      title: "Ракета (12)",
      text: "Разрушает клетку коробки, в которую попала, и сразу доставляет котиков за неё. Остатки коробки распадаются на отдельные части — например, 1×3 станет двумя коробками 1×1.",
    },
    {
      demo: (
        <div className={demoBox}>
          <Move size={38} className="text-[color:var(--accent-ink)]" />
        </div>
      ),
      title: "Управление",
      text: "Тап по коробке — выбрать. Свайп / стрелки — ход. Tab — следующая коробка. U или Ctrl+Z — отмена. R — заново. Esc — пауза.",
    },
  ];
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
        <div className="text-xl font-extrabold text-[color:var(--ink)]">Как играть</div>
      </header>
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-8">
        <div className="flex flex-col gap-4">
          {steps.map((s, i) => (
            <div key={i} className="rounded-3xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] p-3">
              {s.demo}
              <div className="mt-2 text-lg font-extrabold text-[color:var(--ink)]">{s.title}</div>
              <p className="text-sm font-bold leading-snug text-[color:var(--ink-2)]">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
