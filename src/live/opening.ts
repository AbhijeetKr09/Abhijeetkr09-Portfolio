// The opening: a jet engine. Scrolling (or the start button) spools it up and flies the visitor through its centre.
import { ASPECT, FULL, HUB, fanCell } from './fan';
import { AMBER, GlyphCanvas, Grid, LINE, glyphOf } from './glyphs';
import { hash } from './scenes';

const TAU = Math.PI * 2;
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (p: number, from: number, to: number) => {
  const t = clamp((p - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function startOpening(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const intro = root.querySelector<HTMLElement>('[data-intro]')!;
  const words = [...root.querySelectorAll<HTMLElement>('[data-statement] span')];
  const statement = root.querySelector<HTMLElement>('[data-statement]')!;
  const speedOut = root.querySelector<HTMLElement>('[data-speed]')!;
  const start = root.querySelector<HTMLAnchorElement>('[data-start]')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = new GlyphCanvas(canvas);
  let grid = new Grid(1, 1);
  let turn = 0;
  let speed = 0; // radians a second
  let push = 0; // extra spin from the pointer
  let age = still.matches ? 9 : 0;
  let last = 0;
  let visible = false;
  let flying = 0;
  let below = 0.5; // where the buttons end, as a share of the height
  let clear = 0.5; // where the headline ends, as a share of the width

  if (!still.matches) root.classList.add('is-live');

  const throttle = () => {
    if (still.matches) return 0;
    const room = root.offsetHeight - stage.offsetHeight;
    return room > 0 ? clamp((stage.offsetTop - 0) / room) : 0;
  };

  const paint = (p: number) => {
    const g = grid;
    g.clear();
    const wide = g.cols * ASPECT;
    const beside = innerWidth >= 960;
    const base = beside ? Math.min(wide, g.rows) * 0.62 : Math.min(wide * 0.62, g.rows * 0.4);
    // it starts beside the text and drifts to the middle as we fly in
    const centre = smooth(p, 0, 0.32);
    const rest = beside ? clear * g.cols + base / ASPECT : g.cols / 2;
    const cx = rest * (1 - centre) + (g.cols / 2) * centre;
    const cy = g.rows * ((beside ? 0.5 : below + base / g.rows) * (1 - centre) + 0.5 * centre);
    // big enough, in the end, for the hub to swallow the whole screen
    const fill = (Math.hypot(wide / 2, g.rows / 2) / HUB / base) * 1.08;
    const size = base * fill ** clamp(p / 0.64) ** 1.5;
    const hole = HUB * smooth(p, 0.2, 0.5);
    const seen = clamp(age / 1.1) * 1.05;

    for (let y = 0; y < g.rows; y++) {
      for (let x = 0; x < g.cols; x++) {
        const px = (x - cx) * ASPECT;
        const py = y - cy;
        const r = Math.hypot(px, py) / size;
        if (r > 1.02 || r > seen) continue;
        const i = y * g.cols + x;
        const a = Math.atan2(py, px);
        if (r < hole) {
          // inside the engine: air rushing past
          const lane = Math.floor(((a + Math.PI) / TAU) * 90);
          const d = Math.hypot(px, py);
          if (hash(lane, 3) < 0.45 || d < g.rows * 0.36) continue;
          const f = (((Math.log(d) * 1.4 - turn * 0.12 - hash(lane, 7) * 5) % 1) + 1) % 1;
          if (f > 0.9) {
            g.lum[i] = 0.35 + (f - 0.9) * 4;
            g.col[i] = hash(lane, 9) > 0.86 ? AMBER : LINE;
          }
        } else {
          [g.lum[i], g.col[i]] = fanCell(r, a, turn, speed);
        }
      }
    }
    glyphs.clear();
    for (let i = 0; i < g.lum.length; i++) glyphs.put(i % g.cols, (i / g.cols) | 0, glyphOf(g, i), g.col[i]);
  };

  const text = (p: number) => {
    if (still.matches) return;
    const gone = smooth(p, 0.05, 0.26);
    intro.style.opacity = String(1 - gone);
    intro.style.transform = `translateY(${-gone * 3}rem)`;
    intro.style.visibility = gone === 1 ? 'hidden' : 'visible';
    words.forEach((w, i) => (w.style.opacity = smooth(p, 0.5 + (i / words.length) * 0.32, 0.58 + (i / words.length) * 0.32).toFixed(3)));
    statement.style.transform = `scale(${0.86 + 0.14 * smooth(p, 0.45, 0.9)})`;
    speedOut.textContent = `${Math.min(100, Math.round((speed / FULL) * 100))}%`;
  };

  const frame = (now: number) => {
    if (!visible || document.hidden) return;
    requestAnimationFrame(frame);
    if (now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const p = throttle();
    age += dt;
    push *= 0.96;
    speed += (0.5 + p * 8.6 + push - speed) * Math.min(1, dt * 3.2);
    turn += speed * dt;
    paint(p);
    text(p);
  };
  const wake = () => {
    if (!visible || document.hidden || still.matches) return;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  const fit = () => {
    // the fan's left edge stays just clear of the text
    const right = Math.max(...[...root.querySelectorAll('h1, .lead')].map((el) => el.getBoundingClientRect().right));
    clear = (right + 24) / canvas.clientWidth;
    const actions = start.parentElement!;
    below = (actions.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 20) / canvas.clientHeight;
    const small = innerWidth < 960;
    glyphs.fit(small ? 7 : 9, small ? 12 : 15);
    grid = new Grid(glyphs.cols, glyphs.rows);
    paint(throttle());
  };

  // One press runs the whole sequence. Any scroll, touch or key hands control back.
  const stop = () => cancelAnimationFrame(flying);
  start.addEventListener('click', (e) => {
    if (still.matches) return; // plain jump to the statement
    e.preventDefault();
    const from = scrollY;
    const to = root.offsetTop + (root.offsetHeight - stage.offsetHeight) * 0.94;
    const began = performance.now();
    const fly = (now: number) => {
      const t = clamp((now - began) / 4200);
      scrollTo(0, from + (to - from) * (t < 0.8 ? 0.9 * (t / 0.8) ** 1.7 : 0.9 + 0.1 * (1 - (1 - (t - 0.8) / 0.2) ** 2)));
      if (t < 1) flying = requestAnimationFrame(fly);
    };
    stop();
    flying = requestAnimationFrame(fly);
  });
  for (const type of ['wheel', 'touchstart', 'keydown'] as const) addEventListener(type, stop, { passive: true });
  stage.addEventListener('pointermove', (e) => (push = Math.min(5, push + Math.hypot(e.movementX, e.movementY) * 0.006)));

  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (visible && !was) wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(fit).observe(canvas);
  document.fonts.ready.then(fit);
}
