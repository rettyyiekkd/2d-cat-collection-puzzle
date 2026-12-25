export interface FamilyPalette {
  name: string;
  body: string;
  ear: string;
  belly: string;
  line: string;
  box: { base: string; dark: string; light: string; tape: string };
}

// The cat and its box share one palette.
export const FAMILIES: FamilyPalette[] = [
  { name: "рыжие", body: "#F3AD70", ear: "#E88D62", belly: "#FFE1BF", line: "#925E40", box: { base: "#E8AC69", dark: "#C58950", light: "#F8D098", tape: "#DB9C5B" } },
  { name: "розовые", body: "#F4A6BC", ear: "#E77F9E", belly: "#FFE0E7", line: "#9E6076", box: { base: "#EEA0B6", dark: "#D67E98", light: "#FFD0DC", tape: "#E58FA8" } },
  { name: "мятные", body: "#98D8B9", ear: "#70BD9E", belly: "#DBF3E2", line: "#598E77", box: { base: "#91D2B2", dark: "#64AC8C", light: "#C8EBD5", tape: "#79C3A0" } },
  { name: "голубые", body: "#A1CBEE", ear: "#7BAFDC", belly: "#E1EFFA", line: "#638BAB", box: { base: "#9BC8EC", dark: "#75A7D1", light: "#CBE6F8", tape: "#85B8E0" } },
  { name: "сиреневые", body: "#C9B0EB", ear: "#AA8BD3", belly: "#EDE1FA", line: "#8A70AA", box: { base: "#C5A9E8", dark: "#A487C8", light: "#E3D1F6", tape: "#B59ADC" } },
  { name: "лимонные", body: "#F1D778", ear: "#DBB953", belly: "#FFF0BE", line: "#A28742", box: { base: "#EED273", dark: "#CDAE50", light: "#F9E9A5", tape: "#DFC15F" } },
];

export function familyFor(color: number): FamilyPalette {
  return FAMILIES[((color % FAMILIES.length) + FAMILIES.length) % FAMILIES.length];
}