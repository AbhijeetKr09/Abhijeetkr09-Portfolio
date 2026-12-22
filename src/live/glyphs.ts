// Draws a grid of characters fast: every glyph is drawn once into an atlas, then copied.

export const RAMP = ' .,:;-=+*oxO#%@';
const EXTRA = '0123456789abcdefghijklmnopqrstuvwxyz{}()[]<>/_|!?$&"\'';
const CHARS = [...new Set(RAMP + EXTRA)].join('');

export const LINE = 0;
export const MUTED = 1;
export const TEXT = 2;
export const SKY = 3;
export const AMBER = 4;
const TOKENS = ['--glyph-dim', '--muted', '--text', '--sky', '--amber'];

/** One frame of the scene: a brightness, a colour and (optionally) a fixed character per cell. */
export class Grid {
  lum: Float32Array;
  col: Uint8Array;
  chr: Int16Array;
  cols: number;
  rows: number;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.lum = new Float32Array(cols * rows);
    this.col = new Uint8Array(cols * rows);
    this.chr = new Int16Array(cols * rows);
  }

  clear() {
    this.lum.fill(0);
    this.col.fill(LINE);
    this.chr.fill(-1);
  }

  set(x: number, y: number, lum: number, col: number, ch = '') {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const i = y * this.cols + x;
    this.lum[i] = lum;
    this.col[i] = col;
    this.chr[i] = ch ? CHARS.indexOf(ch) : -1;
  }

  write(x: number, y: number, text: string, col: number) {
    for (let i = 0; i < text.length; i++) if (text[i] !== ' ') this.set(x + i, y, 1, col, text[i]);
  }
}

const rampIndex = [...RAMP].map((c) => CHARS.indexOf(c));

/** Which character a cell shows: the fixed one, or one picked by brightness. */
export const glyphOf = (g: Grid, i: number) =>
  g.chr[i] >= 0 ? g.chr[i] : rampIndex[Math.min(RAMP.length - 1, Math.max(0, Math.round(g.lum[i] * (RAMP.length - 1))))];

export class GlyphCanvas {
  cols = 0;
  rows = 0;
  private ctx: CanvasRenderingContext2D;
  private atlas = document.createElement('canvas');
  private w = 0;
  private h = 0;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  /** Fits the grid to the canvas box. Cell sizes are in CSS pixels. */
  fit(cellW: number, cellH: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = this.canvas.getBoundingClientRect();
    this.w = Math.round(cellW * dpr);
    this.h = Math.round(cellH * dpr);
    this.canvas.width = Math.round(box.width * dpr);
    this.canvas.height = Math.round(box.height * dpr);
    this.cols = Math.ceil(this.canvas.width / this.w);
    this.rows = Math.ceil(this.canvas.height / this.h);

    const css = getComputedStyle(this.canvas);
    this.atlas.width = this.w * CHARS.length;
    this.atlas.height = this.h * TOKENS.length;
    const a = this.atlas.getContext('2d')!;
    a.font = `600 ${Math.round(this.h * 0.86)}px ${css.getPropertyValue('--font-code')}`;
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    TOKENS.forEach((token, r) => {
      a.fillStyle = css.getPropertyValue(token);
      for (let i = 0; i < CHARS.length; i++) a.fillText(CHARS[i], (i + 0.5) * this.w, (r + 0.54) * this.h);
    });
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  put(x: number, y: number, glyph: number, col: number) {
    if (glyph <= 0) return;
    const { w, h } = this;
    this.ctx.drawImage(this.atlas, glyph * w, col * h, w, h, x * w, y * h, w, h);
  }
}

/** The picture an <img> chose from its srcset, at its true pixel size (the element itself reports a scaled one). */
export async function truePixels(img: HTMLImageElement) {
  await img.decode();
  const full = new Image();
  full.src = img.currentSrc || img.src;
  await full.decode();
  return full;
}
