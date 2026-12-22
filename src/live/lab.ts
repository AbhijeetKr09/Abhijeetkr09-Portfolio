// The interactive version of the network: a chart, a physics switch and a retrain button.
import { Pinn, takeReadings, truth } from './pinn';

const TRAIN_UNTIL = 6000;

export function startLab(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const toggle = root.querySelector<HTMLInputElement>('input')!;
  const again = root.querySelector<HTMLButtonElement>('button')!;
  const out = (n: string) => root.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const css = getComputedStyle(root);
  const token = (n: string) => css.getPropertyValue(n).trim();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let model = new Pinn(takeReadings());
  let visible = false;
  let running = false;

  const draw = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const { width: w, height: h } = canvas.getBoundingClientRect();
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const X = (t: number) => 14 + t * (w - 28);
    const Y = (u: number) => h * 0.5 - u * h * 0.34;
    const path = (f: (t: number) => number) => {
      ctx.beginPath();
      for (let i = 0; i <= 240; i++) ctx.lineTo(X(i / 240), Y(Math.max(-1.6, Math.min(1.6, f(i / 240)))));
      ctx.stroke();
    };
    // the part of the timeline the network never sees
    ctx.fillStyle = token('--raised');
    ctx.fillRect(X(0.42), 0, w - X(0.42), h);
    ctx.fillStyle = token('--muted');
    ctx.font = `13px ${token('--font')}`;
    ctx.fillText('Readings', X(0), 22);
    ctx.fillText('No readings here', X(0.42) + 12, 22);
    ctx.strokeStyle = token('--line');
    ctx.lineWidth = 1;
    path(() => 0);
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = token('--muted');
    ctx.lineWidth = 1.5;
    path(truth);
    ctx.setLineDash([]);
    ctx.strokeStyle = token('--sky');
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    path((t) => model.predict(t));
    ctx.fillStyle = token('--amber');
    for (const [t, u] of model.readings) {
      ctx.beginPath();
      ctx.arc(X(t), Y(u), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    let miss = 0;
    for (let i = 42; i <= 100; i++) miss += Math.abs(model.predict(i / 100) - truth(i / 100));
    out('epoch').textContent = model.epoch.toLocaleString('en');
    out('miss').textContent = `${Math.round((miss / 59) * 100)}%`;
  };

  const frame = () => {
    if (!visible || document.hidden || model.epoch >= TRAIN_UNTIL) {
      running = false;
      return;
    }
    const until = performance.now() + (still.matches ? 12 : 6);
    const batch = still.matches ? 400 : model.epoch < 300 ? 4 : 20;
    for (let i = 0; i < batch && model.epoch < TRAIN_UNTIL && performance.now() < until; i++) model.step(model.epoch < 3000 ? 0.01 : 0.003);
    if (!still.matches || model.epoch >= TRAIN_UNTIL) draw();
    requestAnimationFrame(frame);
  };
  const run = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  };
  const reset = (keep: boolean) => {
    model = new Pinn(keep ? model.readings : takeReadings(), toggle.checked);
    draw();
    run();
  };

  toggle.addEventListener('change', () => reset(true));
  again.addEventListener('click', () => reset(false));
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) run();
  }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  new ResizeObserver(draw).observe(canvas);
}
