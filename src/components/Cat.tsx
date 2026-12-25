import { memo } from "react";
import { FAMILIES, familyFor } from "../game/palette";

export interface CatPalette {
  body: string;
  ear: string;
  belly: string;
  line: string;
}

export const CAT_PALETTES: CatPalette[] = FAMILIES;

interface CatProps {
  color: number;
  size?: number | string;
  delay?: number;
}

/** A squishy square kitten. */
const Cat = memo(function Cat({ color, size = "100%", delay = 0 }: CatProps) {
  const p = familyFor(color);
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
      <ellipse cx="40" cy="70" rx="27" ry="4" fill={p.line} opacity="0.12" />
      <g className="cat-tail" style={{ animationDelay: `${delay}s`, transformOrigin: "61px 56px" }}>
        <path d="M61 59 C74 61 76 53 72 45" fill="none" stroke={p.line} strokeWidth="9" strokeLinecap="round" />
        <path d="M61 59 C74 61 76 53 72 45" fill="none" stroke={p.body} strokeWidth="6" strokeLinecap="round" />
      </g>
      <path d="M13 29 L15 12 Q15 8 19 11 L31 21 M67 29 L65 12 Q65 8 61 11 L49 21" fill={p.body} stroke={p.line} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M18 23 L19 15 L26 21 Z M62 23 L61 15 L54 21 Z" fill={p.ear} opacity="0.9" />
      <path d="M12 33 Q12 20 25 20 H55 Q68 20 68 33 V56 Q68 69 55 69 H25 Q12 69 12 56 Z" fill={p.body} stroke={p.line} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M20 29 Q22 24 30 24" fill="none" stroke="#FFF" strokeWidth="3" strokeLinecap="round" opacity="0.28" />
      <ellipse cx="40" cy="58" rx="16" ry="8" fill={p.belly} opacity="0.72" />
      <ellipse cx="24" cy="47" rx="5" ry="2.7" fill="#F78FA8" opacity="0.48" />
      <ellipse cx="56" cy="47" rx="5" ry="2.7" fill="#F78FA8" opacity="0.48" />
      <g className="cat-eyes" style={{ animationDelay: `${delay}s` }}>
        <ellipse cx="29.5" cy="39" rx="3.2" ry="3.8" fill={p.line} />
        <ellipse cx="50.5" cy="39" rx="3.2" ry="3.8" fill={p.line} />
        <circle cx="28.5" cy="37.8" r="1.1" fill="#FFF" />
        <circle cx="49.5" cy="37.8" r="1.1" fill="#FFF" />
      </g>
      <path d="M37.7 44 H42.3 L40 46.5 Z" fill="#D77F8D" />
      <path d="M40 46.5 Q37.5 50 34.5 47.5 M40 46.5 Q42.5 50 45.5 47.5" fill="none" stroke={p.line} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M17 44 L22 45 M17 49 L22 48 M63 44 L58 45 M63 49 L58 48" fill="none" stroke={p.line} strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
      <path d="M25 66 Q25 61 29 61 Q33 61 33 66 M47 66 Q47 61 51 61 Q55 61 55 66" fill={p.body} stroke={p.line} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
});

export default Cat;

/** A compact, matching portrait for the label on each box. */
export function CatFace({ color, size = 22 }: { color: number; size?: number }) {
  const p = familyFor(color);
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M4 13 L5 3 L12 8 H20 L27 3 L28 13 V22 Q28 28 22 28 H10 Q4 28 4 22 Z" fill={p.body} stroke={p.line} strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="11" cy="17" r="1.8" fill={p.line} />
      <circle cx="21" cy="17" r="1.8" fill={p.line} />
      <path d="M14.5 21 Q16 23 17.5 21" fill="none" stroke={p.line} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Balloon used by the balloon power-up animation and icons. */
/**
 * The balloon. `outline` draws it as plain line art in the current text colour,
 * the same way the eraser and rocket icons are drawn; otherwise it is filled.
 */
export function BalloonSvg({
  size = 24,
  color = "#FF8FA3",
  outline = false,
}: {
  size?: number;
  color?: string;
  outline?: boolean;
}) {
  const stroke = outline ? "currentColor" : "#8a4a5a";
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={outline ? "none" : color}
      stroke={stroke}
      strokeWidth={outline ? 2 : 1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2C7.6 2 4.5 5.4 4.5 9.6c0 3.6 2.6 6.9 6.2 7.6L12 21l1.3-3.8c3.6-.7 6.2-4 6.2-7.6C19.5 5.4 16.4 2 12 2Z" />
      <path
        d="M8.2 7.2c.6-1.7 2-2.8 3.8-3"
        fill="none"
        stroke={outline ? "currentColor" : "#fff"}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity={outline ? 0.5 : 0.8}
      />
      <path d="M12 21c-.8 1.4.8 1.6 0 3" fill="none" />
    </svg>
  );
}
