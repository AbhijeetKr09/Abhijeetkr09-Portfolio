// The engine's face, shared by the opening and the footer. One call gives one character cell.
import { AMBER, LINE, MUTED, SKY, TEXT } from './glyphs';

const TAU = Math.PI * 2;
const BLADES = 20;
export const ASPECT = 0.6; // cell width / cell height
export const HUB = 0.3; // hub radius, as a share of the fan
export const FULL = 9.6; // radians a second at 100%

const shade = (l: number) => (l > 0.86 ? TEXT : l > 0.5 ? SKY : l > 0.22 ? MUTED : LINE);

/** Brightness and colour at radius `r` (0 to 1) and angle `a`, for a fan that has turned by `turn`. */
export function fanCell(r: number, a: number, turn: number, speed: number): [number, number] {
  if (r > 0.95) return [0.55 + 0.35 * Math.sin(a - 0.9), MUTED];
  if (r > HUB) {
    const blur = Math.min(1, Math.max(0, (speed - 2.5) / 6));
    const f = ((((a - turn) / TAU) * BLADES + r * 2.6) % 1 + 1) % 1;
    const sharp = f > 0.86 ? 1 : 0.1 + f * f * 0.75;
    const smear = 0.42 + 0.2 * Math.sin(a * 5 - turn * 0.4) + 0.14 * Math.sin(r * 60);
    const lum = (sharp * (1 - blur) + smear * blur) * (0.62 + 0.38 * r);
    return [lum, shade(lum)];
  }
  // the painted spiral on the spinner
  const s = (((a - turn) / TAU) % 1 + 1) % 1;
  const on = Math.abs(r - (0.05 + s * 0.2)) < 0.018 + s * 0.022;
  return [on ? 1 : r > 0.275 ? 0.4 : 0.08, on ? AMBER : MUTED];
}
