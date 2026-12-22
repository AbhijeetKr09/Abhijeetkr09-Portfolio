// The small moving pictures in the blog list. Each one is a sketch of the experiment inside the post.
import { loop, sharp, still, tokens } from './canvas';

const TAU = Math.PI * 2;

export function startPreview(row: HTMLElement) {
  const canvas = row.querySelector('canvas')!;
  const kind = canvas.dataset.preview;
  const token = tokens(row);
  let t = 2;
  let pace = 1;
  row.addEventListener('pointerenter', () => (pace = 2.4));
  row.addEventListener('pointerleave', () => (pace = 1));

  const curve = (ctx: CanvasRenderingContext2D, w: number, f: (x: number) => number, colour: string, width = 2) => {
    ctx.strokeStyle = token(colour);
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) ctx.lineTo(x, f(x / w));
    ctx.stroke();
  };

  loop(canvas, (dt) => {
    t += dt * pace;
    const { ctx, w, h } = sharp(canvas);
    if (kind === 'machines') {
      const bad = Math.floor(t / 6) % 4;
      const hurt = Math.max(0, (t % 6) - 1.5) / 4.5;
      for (let i = 0; i < 4; i++) {
        const y = ((i + 0.5) / 4) * h;
        const f = (x: number) => y + (Math.sin(TAU * (x * (2 + i * 0.6) + t * 0.3 + i)) * 0.5 + (i === bad ? hurt * x * Math.sin(TAU * (x * 34 + t * 3)) : 0)) * h * 0.09;
        curve(ctx, w, f, i === bad && hurt > 0.35 ? '--amber' : '--sky');
      }
    } else if (kind === 'physics') {
      const truth = (x: number) => Math.exp(-2 * x) * Math.cos(TAU * 3 * x);
      const lost = 0.5 + 0.5 * Math.sin(t * 0.8);
      const Y = (v: number) => h * 0.5 - v * h * 0.4;
      ctx.setLineDash([2, 5]);
      curve(ctx, w, (x) => Y(truth(x)), '--muted', 1.5);
      ctx.setLineDash([]);
      curve(ctx, w, (x) => Y(truth(x) + Math.max(0, x - 0.4) ** 1.5 * 1.5 * lost * Math.sin(x * 9 + t * 0.4)), '--sky', 2.5);
      ctx.fillStyle = token('--amber');
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc((i / 8) * 0.4 * w + 5, Y(truth((i / 8) * 0.4)), 4, 0, TAU);
        ctx.fill();
      }
    } else {
      // orbits, from read together to a quarter turn late
      const n = Math.max(3, Math.round(w / h / 0.9));
      const r = Math.min(h * 0.4, (w / n) * 0.42);
      for (let i = 0; i < n; i++) {
        const late = (i / (n - 1)) * (Math.PI / 2);
        const cx = ((i + 0.5) / n) * w;
        ctx.strokeStyle = token(i ? '--amber' : '--sky');
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) ctx.lineTo(cx + Math.sin((k / 60) * TAU) * r, h / 2 - Math.cos((k / 60) * TAU + late) * r);
        ctx.stroke();
        ctx.fillStyle = token('--text');
        ctx.beginPath();
        ctx.arc(cx + Math.sin(t * 2) * r, h / 2 - Math.cos(t * 2 + late) * r, 5, 0, TAU);
        ctx.fill();
      }
    }
    return !still.matches;
  });
}
