export type ThemeMode = "light" | "dark";

export interface Accent {
  id: string;
  name: string;
  h: number;
  /** Base saturation, 0–100. */
  s: number;
}

/** Pastel background colours the player can choose from. */
export const ACCENTS: Accent[] = [
  { id: "peach", name: "Персик", h: 28, s: 100 },
  { id: "pink", name: "Розовый", h: 338, s: 100 },
  { id: "red", name: "Красный", h: 3, s: 100 },
  { id: "yellow", name: "Жёлтый", h: 46, s: 100 },
  { id: "mint", name: "Мятный", h: 160, s: 72 },
  { id: "blue", name: "Синий", h: 208, s: 95 },
  { id: "violet", name: "Фиолетовый", h: 268, s: 88 },
  { id: "gray", name: "Серый", h: 220, s: 9 },
];

export const DEFAULT_ACCENT = "peach";

const hsl = (h: number, s: number, l: number, a?: number) =>
  `hsl(${h} ${Math.max(0, Math.min(100, s)).toFixed(1)}% ${l}%${a === undefined ? "" : ` / ${a}`})`;

export function accentById(id: string): Accent {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

/** Every colour the interface uses, derived from a hue and the light/dark mode. */
export function themeVars(mode: ThemeMode, accent: Accent): Record<string, string> {
  const { h, s } = accent;
  if (mode === "light") {
    return {
      "--bg1": hsl(h, s, 97.5),
      "--bg2": hsl(h, s * 0.95, 90),
      "--surface": hsl(h, s, 96),
      "--surface-hi": hsl(h, s, 97.5),
      "--field": hsl(h, s * 0.8, 91),
      "--line": hsl(h, s * 0.6, 82),
      "--edge": hsl(h, s * 0.55, 66),
      "--modal-edge": hsl(h, s * 0.7, 72),
      "--ink": hsl(h, Math.min(s * 0.35, 36), 30),
      "--ink-2": hsl(h, s * 0.22, 50),
      "--ink-3": hsl(h, s * 0.2, 66),
      "--accent-ink": hsl(h, s * 0.6, 38),
      "--power-active-bg": hsl(h, Math.min(s * 0.92, 92), 76),
      "--power-active-edge": hsl(h, Math.min(s * 0.9, 92), 50),
      "--power-active-ink": hsl(h, Math.min(s * 0.8, 85), 22),
      "--power-active-ring": hsl(h, Math.min(s * 0.9, 92), 58, 0.38),
      "--coin-edge": hsl(40, 62, 70),
      "--coin-ink": hsl(42, 90, 27),
      "--locked-bg": hsl(h, s * 0.2, 90),
      "--locked-edge": hsl(h, s * 0.2, 80),
      "--locked-ink": hsl(h, s * 0.15, 70),
      "--star-off": hsl(h, s * 0.2, 86),
      "--badge": hsl(h, s, 98.5),
      "--on-ink": hsl(h, s, 96),
      "--checker": hsl(h, s * 0.6, 40, 0.07),
      "--board-hi": "rgba(255,255,255,0.5)",
      "--shadow": hsl(h, 30, 35, 0.22),
      "--overlay": "rgba(60,40,30,0.38)",
      "--meta": hsl(h, s, 97.5),
    };
  }
  return {
    "--bg1": hsl(h, s * 0.3, 16),
    "--bg2": hsl(h, s * 0.32, 10),
    "--surface": hsl(h, s * 0.22, 23),
    "--surface-hi": hsl(h, s * 0.24, 20),
    "--field": hsl(h, s * 0.22, 18),
    "--line": hsl(h, s * 0.18, 31),
    "--edge": hsl(h, s * 0.26, 12),
    "--modal-edge": hsl(h, s * 0.3, 36),
    "--ink": hsl(h, Math.min(s * 0.5, 45), 91),
    "--ink-2": hsl(h, s * 0.2, 70),
    "--ink-3": hsl(h, s * 0.16, 50),
    "--accent-ink": hsl(h, s * 0.7, 74),
    "--power-active-bg": hsl(h, Math.min(s * 0.78, 88), 68),
    "--power-active-edge": hsl(h, Math.min(s * 0.85, 90), 82),
    "--power-active-ink": hsl(h, Math.min(s * 0.7, 80), 13),
    "--power-active-ring": hsl(h, Math.min(s * 0.8, 88), 72, 0.5),
    "--coin-edge": hsl(42, 45, 38),
    "--coin-ink": hsl(44, 90, 68),
    "--locked-bg": hsl(h, s * 0.12, 20),
    "--locked-edge": hsl(h, s * 0.12, 14),
    "--locked-ink": hsl(h, s * 0.1, 42),
    "--star-off": hsl(h, s * 0.12, 32),
    "--badge": hsl(h, s * 0.2, 27),
    "--on-ink": hsl(h, s * 0.3, 14),
    "--checker": "rgba(255,255,255,0.045)",
    "--board-hi": "rgba(255,255,255,0.05)",
    "--shadow": "rgba(0,0,0,0.35)",
    "--overlay": "rgba(0,0,0,0.55)",
    "--meta": hsl(h, s * 0.3, 16),
  };
}

/** Colour of a swatch circle in the settings screen. */
export function swatchColor(mode: ThemeMode, accent: Accent): string {
  return mode === "light" ? hsl(accent.h, accent.s, 84) : hsl(accent.h, accent.s * 0.45, 30);
}

export function applyTheme(mode: ThemeMode, accentId: string): void {
  const root = document.documentElement;
  const vars = themeVars(mode, accentById(accentId));
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", vars["--meta"]);
}
