import { ArrowLeft, Check, HelpCircle, Home, Lock, Moon, Sparkles, Sun, Volume2, VolumeX } from "lucide-react";
import { ACCENTS, ThemeMode, swatchColor } from "../theme";
import { snd } from "../audio/sound";
import { MenuStyle } from "../game/holiday";

interface SettingsProps {
  theme: ThemeMode;
  accent: string;
  muted: boolean;
  menuStyle: MenuStyle;
  holidayUnlocked: boolean;
  holidayNew: boolean;
  onBack: () => void;
  onTheme: (mode: ThemeMode) => void;
  onAccent: (id: string) => void;
  onToggleMute: () => void;
  onHowTo: () => void;
  onMenuStyle: (style: MenuStyle) => void;
}

const card = "rounded-3xl border-2 border-[color:var(--line)] bg-[color:var(--surface)] p-4";
const title = "mb-3 text-sm font-extrabold uppercase tracking-wider text-[color:var(--accent-ink)]";

export default function Settings(props: SettingsProps) {
  const modes: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Светлая", icon: <Sun size={22} /> },
    { id: "dark", label: "Тёмная", icon: <Moon size={22} /> },
  ];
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
        <div className="text-xl font-extrabold text-[color:var(--ink)]">Настройки</div>
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-8">
        <div className="flex flex-col gap-4">
          <section className={card}>
            <div className={title}>Тема</div>
            <div className="grid grid-cols-2 gap-3">
              {modes.map((m) => {
                const active = props.theme === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      snd.click();
                      props.onTheme(m.id);
                    }}
                    aria-pressed={active}
                    className={`btn-press flex flex-col items-center gap-1 rounded-2xl border-2 border-b-4 py-3 font-extrabold ${
                      active
                        ? "border-[#d96b85] bg-[#ff8fa3] text-white"
                        : "border-[color:var(--line)] bg-[color:var(--surface-hi)] text-[color:var(--ink)]"
                    }`}
                  >
                    {m.icon}
                    {m.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className={card}>
            <div className={`${title} flex items-center gap-2`}>
              Меню
              {props.holidayNew && <span className="rounded-full bg-[#ffd75e] px-2 py-0.5 text-[10px] text-[#805b18]">Новое!</span>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { snd.click(); props.onMenuStyle("classic"); }}
                aria-label="Обычное меню"
                aria-pressed={props.menuStyle === "classic"}
                className={`btn-press flex flex-col items-center gap-1 rounded-2xl border-2 border-b-4 py-3 font-extrabold ${props.menuStyle === "classic" ? "border-[#d96b85] bg-[#ff8fa3] text-white" : "border-[color:var(--line)] bg-[color:var(--surface-hi)] text-[color:var(--ink)]"}`}
              >
                <Home size={22} />
                Обычное
              </button>
              <button
                onClick={() => { snd.click(); props.onMenuStyle("holiday"); }}
                disabled={!props.holidayUnlocked}
                aria-label="Новогоднее меню"
                aria-pressed={props.menuStyle === "holiday"}
                className={`btn-press relative flex flex-col items-center gap-1 rounded-2xl border-2 border-b-4 py-3 font-extrabold ${!props.holidayUnlocked ? "cursor-not-allowed border-[color:var(--line)] bg-[color:var(--surface-hi)] text-[color:var(--ink-3)] opacity-65" : props.menuStyle === "holiday" ? "border-[#d96b85] bg-[#ff8fa3] text-white" : "border-[color:var(--line)] bg-[color:var(--surface-hi)] text-[color:var(--ink)]"}`}
              >
                <Sparkles size={22} />
                Новогоднее
                {!props.holidayUnlocked && <Lock size={13} className="absolute right-2 top-2" />}
              </button>
            </div>
            {!props.holidayUnlocked && (
              <p className="mt-2 text-center text-xs font-bold text-[color:var(--ink-2)]">
                Откроется после прохождения 100-го уровня
              </p>
            )}
          </section>

          <section className={card}>
            <div className={title}>Цвет фона</div>
            <div className="grid grid-cols-4 gap-x-2 gap-y-3">
              {ACCENTS.map((a) => {
                const active = props.accent === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => {
                      snd.click();
                      props.onAccent(a.id);
                    }}
                    aria-label={a.name}
                    aria-pressed={active}
                    className="flex flex-col items-center gap-1"
                  >
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full"
                      style={{
                        background: swatchColor(props.theme, a),
                        border: active ? "3px solid var(--ink)" : "3px solid var(--line)",
                        boxShadow: active ? "0 0 0 3px var(--surface-hi)" : "none",
                      }}
                    >
                      {active && <Check size={20} strokeWidth={3.2} className="text-[color:var(--ink)]" />}
                    </span>
                    <span className="text-[11px] font-bold text-[color:var(--ink-2)]">{a.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={`${card} flex flex-col gap-2`}>
            <button
              onClick={() => {
                snd.click();
                props.onToggleMute();
              }}
              className="btn-press flex items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface-hi)] px-4 py-3 font-extrabold text-[color:var(--ink)]"
            >
              {props.muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
              <span className="flex-1 text-left">Звук</span>
              <span className="text-sm text-[color:var(--ink-2)]">{props.muted ? "выкл" : "вкл"}</span>
            </button>
            <button
              onClick={() => {
                snd.click();
                props.onHowTo();
              }}
              className="btn-press flex items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-[color:var(--surface-hi)] px-4 py-3 font-extrabold text-[color:var(--ink)]"
            >
              <HelpCircle size={22} />
              <span className="flex-1 text-left">Как играть</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
