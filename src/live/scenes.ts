// The four pictures the stage can draw. Each one fills a Grid for time t (seconds).
import { AMBER, LINE, MUTED, SKY, TEXT, type Grid } from './glyphs';
import { Pinn, takeReadings, truth } from './pinn';
import { Sensors } from './signal';

const ASPECT = 0.6; // cell width / cell height
export const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface World {
  sensors: Sensors;
  model: Pinn;
  photo: { w: number; h: number; lum: Float32Array; tone: Uint8Array } | null;
}

export const newWorld = (): World => ({
  sensors: new Sensors(),
  model: new Pinn(takeReadings()),
  photo: null,
});

/** 0. Walking down a server aisle. */
export function servers(g: Grid, t: number) {
  const cx = g.cols * 0.54;
  const cy = g.rows * 0.5;
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      const u = ((x - cx) * ASPECT) / g.rows;
      const v = (y - cy) / g.rows;
      const depth = 0.34 / Math.max(0.02, Math.abs(u));
      const high = v * depth;
      const i = y * g.cols + x;
      const light = Math.min(1, 1.25 / depth);
      if (Math.abs(high) < 0.42 && depth < 14) {
        const along = depth * 2.2 + t * 0.55;
        const rack = Math.floor(along);
        const inRack = along - rack;
        const shelf = Math.floor((high + 0.42) * 26);
        const id = rack * 2 + (u > 0 ? 1 : 0);
        if (inRack < 0.09) {
          g.lum[i] = 0.75 * light;
          g.col[i] = MUTED;
        } else if (shelf % 2 === 0) {
          const unit = Math.floor(inRack * 9);
          const lit = hash(id * 13 + unit, shelf + Math.floor(t * (1 + 3 * hash(id, shelf)))) > 0.72;
          g.lum[i] = (lit ? 1 : 0.2) * (0.35 + 0.65 * light);
          g.col[i] = lit ? (hash(id, shelf + unit) > 0.8 ? AMBER : SKY) : LINE;
        } else {
          g.lum[i] = 0.3 * light;
          g.col[i] = LINE;
        }
      } else {
        // floor and ceiling tiles
        const d = 0.42 / Math.max(0.02, Math.abs(v));
        const tile = ((d * 2.2 + t * 0.55) % 1 + 1) % 1;
        if (tile < 0.12 && d < 9) {
          g.lum[i] = 0.42 / d ** 0.5;
          g.col[i] = LINE;
        }
      }
    }
  }
}

/** 1. This site, painted from the top down out of its own screenshot. */
export function page(g: Grid, since: number, world: World) {
  const p = world.photo;
  if (!p) return;
  const wide = Math.min(g.cols * 0.91, (g.rows * 0.88 * 1.25) / ASPECT);
  const tall = (wide * ASPECT) / 1.25;
  const x0 = Math.round(g.cols * 0.52 - wide / 2);
  const y0 = Math.round((g.rows - tall) / 2);
  const painted = tall * Math.min(1, since / 1.6);
  for (let y = 0; y < painted; y++) {
    for (let x = 0; x < wide; x++) {
      const px = Math.min(p.w - 1, Math.floor((x / wide) * p.w));
      const py = Math.min(p.h - 1, Math.floor((y / tall) * p.h));
      const k = py * p.w + px;
      const l = p.lum[k];
      const edge = y > painted - 1.2 && since < 1.6;
      g.set(x0 + x, y0 + y, edge ? 1 : l < 0.12 ? 0.07 : 0.22 + l * 0.78, edge || p.tone[k] === 2 ? AMBER : p.tone[k] === 1 ? SKY : l < 0.12 ? LINE : TEXT);
    }
  }
}

/** 2. Four sensor channels scrolling past. */
export function signals(g: Grid, _t: number, world: World) {
  const lane = g.rows / 4;
  const x0 = Math.round(g.cols * 0.08);
  for (let c = 0; c < 4; c++) {
    const mid = lane * (c + 0.5);
    const rough = c === 2 && world.sensors.roughness(c) > 0.09;
    const col = rough ? AMBER : c % 2 ? SKY : TEXT;
    let prev = NaN;
    for (let x = x0; x < g.cols; x++) {
      g.set(x, mid, 0.14, LINE);
      const y = Math.round(mid - world.sensors.at(c, (g.cols - x) * 5) * lane * 0.42);
      const from = Number.isNaN(prev) ? y : prev;
      for (let k = Math.min(from, y); k <= Math.max(from, y); k++) g.set(x, k, k === y ? 0.95 : 0.5, col);
      prev = y;
    }
    g.write(x0, Math.round(mid - lane * 0.42), `channel ${c + 1}${rough ? ' shaking' : ''}`, rough ? AMBER : MUTED);
  }
}

/** 3. The network learning: dots are the truth, o is a reading, # is its current guess. */
export function learning(g: Grid, _t: number, world: World) {
  const m = world.model;
  const x0 = Math.round(g.cols * 0.08);
  const wide = g.cols * 0.86;
  const Y = (u: number) => g.rows * 0.5 - u * g.rows * 0.36;
  for (let x = 0; x <= wide; x++) {
    g.set(x0 + x, Y(0), 0.14, LINE);
    if (x % 2 === 0) g.set(x0 + x, Y(truth(x / wide)), 0.3, MUTED, '.');
  }
  const stop = Math.round(x0 + wide * 0.4) + 2;
  for (let y = Math.round(g.rows * 0.12); y < g.rows * 0.9; y += 2) g.set(stop, y, 1, LINE, '|');
  g.write(stop + 2, Math.round(g.rows * 0.12), 'no readings past here', MUTED);
  let prev = NaN;
  for (let x = 0; x <= wide; x++) {
    const y = Math.round(Y(Math.max(-1.35, Math.min(1.35, m.predict(x / wide)))));
    const from = Number.isNaN(prev) ? y : prev;
    for (let k = Math.min(from, y); k <= Math.max(from, y); k++) g.set(x0 + x, k, 0.9, SKY, '#');
    prev = y;
  }
  for (const [t, u] of m.readings) {
    g.set(x0 + t * wide, Y(u), 1, AMBER, '@');
    g.set(x0 + t * wide + 1, Y(u), 1, AMBER, '@');
  }
}
