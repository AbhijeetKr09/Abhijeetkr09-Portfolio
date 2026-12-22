// The end of the visit: the engine from the opening coasts to a stop. Moving over it spins it up again.
import { loop, still } from './canvas';
import { ASPECT, FULL, fanCell } from './fan';
import { GlyphCanvas, Grid, glyphOf } from './glyphs';

export function startFooter(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const out = root.querySelector<HTMLElement>('[data-speed]')!;
  const glyphs = new GlyphCanvas(canvas);
  let grid = new Grid(1, 1);
  let turn = 0.4;
  let speed = 0;
  let owed = 0;

  const paint = () => {
    const g = grid;
    g.clear();
    glyphs.clear();
    // the fan sits on the bottom edge, so only its upper half shows
    const size = Math.min(g.rows * 0.98, (g.cols * ASPECT) / 2);
    for (let y = 0; y < g.rows; y++) {
      for (let x = 0; x < g.cols; x++) {
        const [px, py] = [(x - g.cols / 2) * ASPECT, y - g.rows];
        const r = Math.hypot(px, py) / size;
        if (r > 1) continue;
        const i = y * g.cols + x;
        [g.lum[i], g.col[i]] = fanCell(r, Math.atan2(py, px), turn, speed);
        glyphs.put(x, y, glyphOf(g, i), g.col[i]);
      }
    }
    out.textContent = `${Math.round((speed / FULL) * 100)}%`;
  };

  const wake = loop(canvas, (dt) => {
    if (still.matches) return false;
    owed += dt;
    if (owed < 0.03) return;
    speed *= Math.exp(-owed * 0.55);
    if (speed < 0.05) speed = 0;
    turn += speed * owed;
    owed = 0;
    paint();
    return speed > 0;
  });

  const fit = () => {
    const small = innerWidth < 960;
    glyphs.fit(small ? 7 : 9, small ? 12 : 15);
    grid = new Grid(glyphs.cols, glyphs.rows);
    paint();
  };
  new ResizeObserver(fit).observe(canvas);
  document.fonts.ready.then(fit);
  if (still.matches) return;
  out.parentElement!.hidden = false;

  // still turning fast when the visitor gets here
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      speed = FULL;
      wake();
    },
    { threshold: 0.3 },
  ).observe(canvas);
  canvas.addEventListener('pointermove', (e) => {
    speed = Math.min(FULL, speed + Math.hypot(e.movementX, e.movementY) * 0.03);
    wake();
  });
  canvas.addEventListener('pointerdown', () => {
    speed = FULL;
    wake();
  });
}
