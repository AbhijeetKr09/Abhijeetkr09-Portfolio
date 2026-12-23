// The scroll story. One canvas of characters stays put while the chapters scroll past it,
// and dissolves from one picture to the next between chapters.
import { AMBER, GlyphCanvas, Grid, SKY, glyphOf, truePixels } from './glyphs';
import { hash, learning, newWorld, page, servers, signals } from './scenes';
import { Pinn, takeReadings } from './pinn';

const TRAIN_UNTIL = 4000;

export function startStory(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')!;
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-rail] a')];
  const shot = root.querySelector<HTMLImageElement>('[data-shot]')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = new GlyphCanvas(canvas);
  const world = newWorld();
  let a = new Grid(1, 1);
  let b = a;
  let noise = new Float32Array(1);
  let clock = 0;
  let last = 0;
  let active = -1;
  let enteredAt = 0;
  let visible = false;

  root.classList.add('is-live');

  const fit = () => {
    const small = innerWidth < 960;
    glyphs.fit(small ? 6 : 9, small ? 10 : 15);
    a = new Grid(glyphs.cols, glyphs.rows);
    b = new Grid(glyphs.cols, glyphs.rows);
    noise = Float32Array.from(a.lum, (_, i) => hash(i % a.cols, Math.floor(i / a.cols)) * 0.75 + ((i % a.cols) / a.cols) * 0.25);
    draw();
  };

  // The frontend scene is sampled from a real screenshot of this site.
  const readPhoto = (img: HTMLImageElement) => {
    const w = 240;
    const h = Math.round(w / 1.25);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    const scale = img.naturalWidth / w;
    x.drawImage(img, 0, 0, img.naturalWidth, h * scale, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    const lum = new Float32Array(w * h);
    const tone = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const [r, gr, bl] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      lum[i] = (r * 0.3 + gr * 0.59 + bl * 0.11) / 255;
      tone[i] = r - bl > 60 ? 2 : bl - r > 40 ? 1 : 0;
    }
    world.photo = { w, h, lum, tone };
  };

  /** Story position: 0 to 3 are the chapters, fractions are in between. */
  const position = () => {
    // on small screens the text sits below the picture, so chapters change earlier
    const mid = innerHeight * (innerWidth < 960 ? 0.95 : 0.55);
    const centre = steps.map((s) => {
      const r = s.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    if (centre[0] >= mid) return 0;
    for (let i = 1; i < centre.length; i++) if (centre[i] >= mid) return i - (centre[i] - mid) / (centre[i] - centre[i - 1]);
    return centre.length - 1;
  };

  const scene = (g: Grid, n: number) => {
    g.clear();
    if (n === 0) servers(g, clock + scrollY / 420);
    else if (n === 1) page(g, still.matches ? 9 : clock - enteredAt, world);
    else if (n === 2) signals(g, clock, world);
    else learning(g, clock, world);
  };

  const draw = () => {
    const pos = position();
    const from = Math.floor(pos);
    const mix = Math.min(1, Math.max(0, (pos - from - 0.28) / 0.44));
    const near = mix > 0.5 ? from + 1 : from;
    if (near !== active) enter(near);

    if (mix < 1) scene(a, from);
    if (mix > 0) scene(b, from + 1);
    glyphs.clear();
    const cut = still.matches ? Math.round(mix) : mix;
    for (let i = 0; i < noise.length; i++) {
      const x = i % a.cols;
      const y = (i / a.cols) | 0;
      const gone = cut - noise[i];
      const g = cut >= 1 || (cut > 0 && gone > 0) ? b : a;
      // cells scramble for a moment as they change over
      const busy = cut > 0 && cut < 1 && Math.abs(gone) < 0.05;
      if (busy && a.lum[i] + b.lum[i] > 0.1) glyphs.put(x, y, 15 + ((Math.random() * 40) | 0), Math.random() > 0.7 ? AMBER : SKY);
      else glyphs.put(x, y, glyphOf(g, i), g.col[i]);
    }
  };

  const enter = (n: number) => {
    active = n;
    enteredAt = clock;
    steps.forEach((s, i) => s.classList.toggle('is-active', i === n));
    links.forEach((l, i) => (i === n ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current')));
    if (n === 3) world.model = new Pinn(takeReadings());
    root.dataset.scene = String(n);
  };

  const put = (name: string, value: string) => {
    const el = root.querySelector(`[data-out="${name}"]`);
    if (el && el.textContent !== value) el.textContent = value;
  };

  let lastText = 0;
  const readouts = (now: number) => {
    if (now - lastText < 200) return;
    lastText = now;
    if (active === 2) {
      put('samples', (world.sensors.read * 4).toLocaleString('en'));
      put('rough', world.sensors.roughness(2) > 0.09 ? 'Shaking' : 'Smooth');
    }
    if (active === 3) {
      put('epoch', world.model.epoch.toLocaleString('en'));
      put('data-error', world.model.dataError.toFixed(5));
      put('physics-error', world.model.physicsError.toFixed(5));
    }
  };

  const work = (seconds: number) => {
    if (active === 2 || active === -1) world.sensors.sample(seconds);
    if (active === 3) {
      const until = performance.now() + 5;
      // slow at first, so the wrong guesses are visible
      const steps = world.model.epoch < 300 ? 3 : 12;
      for (let i = 0; i < steps && world.model.epoch < TRAIN_UNTIL && performance.now() < until; i++) world.model.step();
    }
  };

  const frame = (now: number) => {
    if (!visible || document.hidden) return;
    requestAnimationFrame(frame);
    if (now - last < 30) return;
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!still.matches) clock += seconds;
    work(seconds);
    draw();
    readouts(now);
  };
  const wake = () => {
    if (!visible || document.hidden) return;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  world.sensors.sample(4);
  root.querySelector('[data-shake]')?.addEventListener('click', () => world.sensors.shake());
  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (visible && !was) wake();
  }).observe(root);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(fit).observe(canvas);
  truePixels(shot).then(readPhoto).catch(() => {});
  document.fonts.ready.then(fit);
  visitFacts(put);
}

/** Real numbers from the browser about this page load. */
function visitFacts(put: (name: string, value: string) => void) {
  const kb = (n: number) => `${Math.max(1, Math.round(n / 1024)).toLocaleString('en')} KB`;
  const ms = (n: number) => `${Math.max(1, Math.round(n)).toLocaleString('en')} ms`;
  let shift = 0;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) shift += e.value;
      put('shift', shift.toFixed(3));
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    /* not supported here */
  }
  const fill = () => {
    const [nav] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    if (nav) {
      put('answered', ms(nav.responseStart - nav.requestStart));
      put('ready', ms(nav.domContentLoadedEventEnd - nav.startTime));
      put('html', kb(nav.encodedBodySize));
    }
    const js = files.filter((f) => /\.(m?js|ts)(\?|$)/.test(f.name));
    put('elements', document.querySelectorAll('*').length.toLocaleString('en'));
    put('js', js.length ? kb(js.reduce((n, f) => n + f.encodedBodySize, 0)) : 'Inline');
    put('shift', shift.toFixed(3));
  };
  if (document.readyState === 'complete') setTimeout(fill, 50);
  else addEventListener('load', () => setTimeout(fill, 50));
}
