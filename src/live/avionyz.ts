// Four small demos, one for each part of Avionyz. Everything here is simulated and says so on the page.
import { loop, sharp, still, tokens } from './canvas';

export function startAvionyz(root: HTMLElement) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = tabs.map((t) => root.querySelector<HTMLElement>(`#${t.getAttribute('aria-controls')}`)!);
  const pick = (n: number, focus = false) => {
    tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === n));
      t.tabIndex = i === n ? 0 : -1;
      panels[i].hidden = i !== n;
    });
    if (focus) tabs[n].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      pick((i + step + tabs.length) % tabs.length, true);
    });
  });
  root.classList.add('is-live');
  pick(0);

  windowSize(panels[0]);
  newsroom(panels[1]);
  graph(panels[2]);
  functions(panels[3]);
}

/** The site: shrink the window and the phone layout takes over. */
function windowSize(panel: HTMLElement) {
  const range = panel.querySelector('input')!;
  const frame = panel.querySelector<HTMLElement>('[data-window]')!;
  const set = () => {
    const small = Number(range.value) < 45;
    frame.style.width = `${range.value}%`;
    frame.classList.toggle('is-phone', small);
    range.setAttribute('aria-valuetext', small ? 'Phone size' : 'Desktop size');
  };
  range.addEventListener('input', set);
  set();
}

/** The CMS: what you type goes live on the front page. */
function newsroom(panel: HTMLElement) {
  const form = panel.querySelector('form')!;
  const input = panel.querySelector('input')!;
  const page = panel.querySelector<HTMLElement>('[data-front]')!;
  const lead = panel.querySelector<HTMLElement>('[data-lead]')!;
  const when = panel.querySelector<HTMLElement>('[data-when]')!;
  const words = panel.dataset;
  input.addEventListener('input', () => {
    lead.textContent = input.value || input.defaultValue;
    when.textContent = words.draft!;
    page.classList.remove('is-out');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    lead.textContent = input.value.trim() || input.defaultValue;
    when.textContent = words.live!;
    page.classList.remove('is-out');
    void page.offsetWidth; // restart the animation
    page.classList.add('is-out');
  });
}

/** The dashboard: values keep arriving; the pointer or the arrow keys read any of them. */
function graph(panel: HTMLElement) {
  const canvas = panel.querySelector('canvas')!;
  const out = panel.querySelector<HTMLElement>('[data-value]')!;
  const token = tokens(panel);
  const values: number[] = [];
  let level = 52;
  const next = () => {
    const n = values.length;
    level += (Math.random() - 0.5) * 3 + (55 - level) * 0.03;
    values.push(level + 11 * Math.sin(n / 9) + 5 * Math.sin(n / 3.1));
  };
  while (values.length < 90) next();
  const SHOWN = 80;
  let slide = 0;
  let at = -1; // where the reader is pointing, 0 to 1
  let low = 30;
  let high = 80;

  const draw = () => {
    const { ctx, w, h } = sharp(canvas);
    if (!w) return;
    const view = values.slice(-SHOWN - 2);
    low += (Math.min(...view) - 6 - low) * 0.08;
    high += (Math.max(...view) + 8 - high) * 0.08;
    const X = (i: number) => ((i - slide) / (SHOWN - 1)) * w;
    const Y = (v: number) => h - 20 - ((v - low) / (high - low)) * (h - 60);
    ctx.strokeStyle = token('--line');
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const y = 40 + (k / 4) * (h - 60);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const line = new Path2D();
    view.forEach((v, i) => line.lineTo(X(i), Y(v)));
    const under = new Path2D(line);
    under.lineTo(X(view.length - 1), h);
    under.lineTo(X(0), h);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = token('--sky');
    ctx.fill(under);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = token('--sky');
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke(line);
    const i = Math.min(view.length - 1, Math.max(0, Math.round((at < 0 ? 0.9 : at) * (SHOWN - 1) + slide)));
    const [x, y] = [X(i), Y(view[i])];
    ctx.strokeStyle = token('--amber');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillStyle = token('--amber');
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    out.textContent = view[i].toFixed(1);
  };

  const wake = loop(canvas, (dt) => {
    if (!still.matches) slide += dt * 2.2;
    if (slide >= 1) {
      slide -= 1;
      next();
      if (values.length > 400) values.splice(0, 200);
    }
    draw();
    return !still.matches;
  });
  canvas.addEventListener('pointermove', (e) => {
    at = e.offsetX / canvas.clientWidth;
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    at = -1;
    wake();
  });
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    at = Math.min(1, Math.max(0, (at < 0 ? 0.9 : at) + step / SHOWN));
    wake();
  });
}

/** Serverless: a function starts for each reader, works for a moment and is gone. */
function functions(panel: HTMLElement) {
  const canvas = panel.querySelector('canvas')!;
  const out = (n: string) => panel.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const token = tokens(panel);
  const COLS = 30;
  const ROWS = 12;
  const left = new Float32Array(COLS * ROWS); // seconds of work left, per slot
  const glow = new Float32Array(COLS * ROWS);
  let waiting = 0;
  let served = 0;

  const wake = loop(canvas, (dt) => {
    const arrivals = Math.min(waiting, Math.ceil(waiting * dt * 3));
    for (let n = 0; n < arrivals; n++) {
      // take a free slot near the middle first, so a crowd spreads outwards
      let best = -1;
      let score = Infinity;
      for (let k = 0; k < 14; k++) {
        const i = Math.floor(Math.random() * left.length);
        const d = Math.hypot((i % COLS) - COLS / 2, (Math.floor(i / COLS) - ROWS / 2) * 1.6);
        if (left[i] <= 0 && d < score) [best, score] = [i, d];
      }
      if (best < 0) break;
      left[best] = 0.5 + Math.random() * 1.3;
      waiting--;
    }
    const { ctx, w, h } = sharp(canvas);
    const cell = Math.min(w / COLS, h / ROWS);
    const x0 = (w - cell * COLS) / 2;
    const y0 = (h - cell * ROWS) / 2;
    let busy = 0;
    let fading = false;
    for (let i = 0; i < left.length; i++) {
      if (left[i] > 0) {
        left[i] -= dt;
        glow[i] = 1;
        if (left[i] <= 0) served++;
        else busy++;
      } else if (glow[i] > 0) glow[i] = Math.max(0, glow[i] - dt * 1.8);
      if (glow[i] > 0) fading = true;
      const x = x0 + (i % COLS) * cell;
      const y = y0 + Math.floor(i / COLS) * cell;
      const working = left[i] > 0;
      const size = cell * (working ? 0.82 : 0.16 + 0.5 * glow[i]);
      ctx.fillStyle = token(working ? '--amber' : glow[i] > 0 ? '--sky' : '--glyph-dim');
      ctx.globalAlpha = working ? 1 : Math.max(0.6, glow[i]);
      ctx.fillRect(x + (cell - size) / 2, y + (cell - size) / 2, size, size);
    }
    ctx.globalAlpha = 1;
    out('busy').textContent = String(busy);
    out('served').textContent = served.toLocaleString('en');
    out('idle').textContent = busy + waiting ? '' : panel.dataset.idle!;
    return busy + waiting > 0 || fading;
  });
  panel.querySelectorAll<HTMLButtonElement>('[data-send]').forEach((b) =>
    b.addEventListener('click', () => {
      waiting = Math.min(900, waiting + Number(b.dataset.send));
      out('idle').textContent = '';
      wake();
    }),
  );
}
