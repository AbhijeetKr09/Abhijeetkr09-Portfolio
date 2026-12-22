// Shared helpers for the line drawings: a crisp canvas, and a loop that only runs while it can be seen.
export const still = matchMedia('(prefers-reduced-motion: reduce)');

export function sharp(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function tokens(el: Element) {
  const css = getComputedStyle(el);
  return (name: string) => css.getPropertyValue(name).trim();
}

/** Calls `tick(seconds)` every frame while `el` is on screen. `tick` returns false to rest until `wake` is called. */
export function loop(el: Element, tick: (seconds: number) => boolean | void) {
  let visible = false;
  let running = false;
  let last = 0;
  const frame = (now: number) => {
    if (!visible || document.hidden) {
      running = false;
      return;
    }
    const go = tick(Math.min(0.1, (now - last) / 1000));
    last = now;
    if (go === false) running = false;
    else requestAnimationFrame(frame);
  };
  const wake = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  }).observe(el);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(wake).observe(el);
  return wake;
}
