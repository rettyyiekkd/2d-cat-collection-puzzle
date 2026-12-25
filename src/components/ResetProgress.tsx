import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronsRight, Trash2, TriangleAlert } from "lucide-react";
import { snd } from "../audio/sound";

type ResetStep = "idle" | "armed" | "warning";

const THUMB_SIZE = 48;

function ResetSlider({ onConfirm }: { onConfirm: () => void }) {
  const [percent, setPercent] = useState(0);
  const drag = useRef<{ id: number; x: number; y: number; travel: number } | null>(null);

  function rewind() {
    drag.current = null;
    setPercent(0);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (drag.current || !event.isPrimary || event.button !== 0) return;
    const thumb = event.currentTarget;
    const travel = thumb.parentElement!.clientWidth - thumb.offsetWidth;
    if (travel <= 0) return;
    thumb.focus({ preventScroll: true });
    thumb.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, travel };
    setPercent(0);
  }

  function slide(event: PointerEvent<HTMLDivElement>) {
    const origin = drag.current;
    if (!origin || event.pointerId !== origin.id) return;
    if (Math.abs(event.clientY - origin.y) > 56) return rewind();
    const fraction = (event.clientX - origin.x) / origin.travel;
    const position = fraction >= 0.94 ? 100 : Math.max(0, Math.round(fraction * 100));
    // Crossing the end is reversible until the player actually lets go there.
    if (event.type === "pointerup") {
      rewind();
      if (position === 100) onConfirm();
    } else {
      setPercent(position);
    }
  }

  return (
    <div className="reset-track mt-5 rounded-full border-2 p-1">
      <div className="relative h-12 select-none">
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center pl-5 text-sm font-extrabold"
          style={{
            opacity: Math.max(0, 1 - percent / 35),
            color: percent > 20 ? "#fff" : undefined,
          }}
        >
          Сдвинь вправо
          <Trash2 className="absolute right-3" size={19} aria-hidden="true" />
        </div>
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-full">
          <div
            className="h-full rounded-full bg-[#cd3653]"
            style={{
              // The right edge follows the thumb's right edge, including its circle.
              width: `min(100%, calc(${percent}% + ${(100 - percent) * (THUMB_SIZE / 100)}px))`,
            }}
          />
        </div>
        {percent === 100 && (
          <span className="pointer-events-none absolute inset-y-0 left-0 right-12 z-10 flex items-center justify-center font-extrabold text-white">Отпусти</span>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Сдвинь вправо для сброса прогресса"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="reset-thumb absolute top-0 z-20 flex size-12 touch-none items-center justify-center rounded-full border-b-4 border-[#a7253f] bg-[#e44460] text-white shadow-md"
          style={{ left: `${percent}%`, transform: `translateX(-${percent}%)` }}
          onPointerDown={start}
          onPointerMove={slide}
          onPointerUp={slide}
          onPointerCancel={rewind}
          onLostPointerCapture={rewind}
          onBlur={rewind}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (drag.current || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            const delta = event.key === "ArrowRight" ? 10 : -10;
            setPercent((value) => Math.max(0, Math.min(100, value + delta)));
          }}
          onKeyUp={(event) => {
            if (!drag.current && event.key === "ArrowRight" && percent === 100) onConfirm();
          }}
        >
          <ChevronsRight size={26} strokeWidth={3} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

function ResetWarning({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    cancelButton.current?.focus({ preventScroll: true });
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="reset-warning anim-modal m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border-4 border-[color:var(--modal-edge)] bg-[color:var(--surface-hi)] text-center text-[color:var(--ink)] shadow-2xl"
      aria-labelledby="reset-heading"
      aria-describedby="reset-description"
      onCancel={onCancel}
      onClick={(event) => { if (event.target === event.currentTarget) onCancel(); }}
    >
      <div className="p-5">
        <TriangleAlert className="mx-auto mb-2 text-[#e44460]" size={40} strokeWidth={2.3} aria-hidden="true" />
        <h2 id="reset-heading" className="text-2xl font-black max-[359px]:text-xl">Сбросить прогресс?</h2>
        <p id="reset-description" className="mt-2 text-sm font-bold leading-snug">
          Рекорды обоих режимов, монеты и активки сбросятся. Отменить это действие нельзя.
        </p>
        <ResetSlider onConfirm={onConfirm} />
        <button
          ref={cancelButton}
          className="btn-press mt-3 w-full rounded-2xl border-b-4 border-[color:var(--edge)] bg-[color:var(--surface)] py-3 font-extrabold"
          onClick={() => { snd.click(); onCancel(); }}
        >
          Отмена
        </button>
      </div>
    </dialog>
  );
}

export default function ResetProgress({ onReset }: { onReset: () => void }) {
  const [step, setStep] = useState<ResetStep>("idle");
  const armed = step !== "idle";
  return (
    <>
      <button
        onClick={() => { snd.click(); setStep(armed ? "warning" : "armed"); }}
        aria-haspopup={armed ? "dialog" : undefined}
        className={`btn-press mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 py-3 font-extrabold max-[359px]:text-sm ${
          armed ? "border-[#ac293f] bg-[#d53751] text-white" : "border-[color:var(--locked-edge)] bg-[color:var(--locked-bg)] text-[color:var(--ink-2)]"
        }`}
      >
        <Trash2 size={18} />
        {armed ? "Точно сбросить весь прогресс?" : "Сбросить прогресс"}
      </button>
      {step === "warning" && (
        <ResetWarning
          onCancel={() => setStep("idle")}
          onConfirm={() => { snd.click(); setStep("idle"); onReset(); }}
        />
      )}
    </>
  );
}