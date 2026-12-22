// Two sensors a quarter turn apart on one shaft. Reading the second one late bends the orbit.
import { loop, sharp, still, tokens } from './canvas';

const TAU = Math.PI * 2;

// #region clock
/** What the two sensors report at time t (seconds). The second is read `late` seconds after the first. */
export function readShaft(t: number, turnsPerSecond: number, late: number) {
  const angle = (time: number) => 2 * Math.PI * turnsPerSecond * time;
  return {
    first: Math.sin(angle(t)),
    second: Math.cos(angle(t + late)),
  };
}

/** How far the shaft turns, in degrees, while the second sensor waits. */
export const turnedMeanwhile = (turnsPerSecond: number, late: number) => 360 * turnsPerSecond * late;
// #endregion clock

export function startClock(root: HTMLElement) {
  const orbit = root.querySelector<HTMLCanvasElement>('[data-orbit]')!;
  const waves = root.querySelector<HTMLCanvasElement>('[data-waves]')!;
  const delay = root.querySelector<HTMLInputElement>('[data-delay]')!;
  const speed = root.querySelector<HTMLInputElement>('[data-speed]')!;
  const out = (n: string) => root.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const token = tokens(root);
  let late = Number(delay.value) / 1000;
  let phase = 0;

  const draw = () => {
    const hz = Number(speed.value);
    {
      const { ctx, w, h } = sharp(orbit);
      const r = Math.min(w, h) * 0.38;
      const [cx, cy] = [w / 2, h / 2];
      ctx.strokeStyle = token('--line');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.2, cy);
      ctx.lineTo(cx + r * 1.2, cy);
      ctx.moveTo(cx, cy - r * 1.2);
      ctx.lineTo(cx, cy + r * 1.2);
      ctx.stroke();
      const path = (wait: number) => {
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const s = readShaft(i / 160 / hz, hz, wait);
          ctx.lineTo(cx + s.first * r, cy - s.second * r);
        }
        ctx.stroke();
      };
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = token('--muted');
      ctx.lineWidth = 1.5;
      path(0);
      ctx.setLineDash([]);
      ctx.strokeStyle = token('--amber');
      ctx.lineWidth = 3;
      path(late);
      const now = readShaft(phase / hz, hz, late);
      ctx.fillStyle = token('--text');
      ctx.beginPath();
      ctx.arc(cx + now.first * r, cy - now.second * r, 8, 0, TAU);
      ctx.fill();
    }
    {
      const { ctx, w, h } = sharp(waves);
      const lane = h / 2;
      (['first', 'second'] as const).forEach((which, k) => {
        const mid = lane * (k + 0.5);
        const line = (wait: number, colour: string, dash: number[], width: number) => {
          ctx.setLineDash(dash);
          ctx.strokeStyle = token(colour);
          ctx.lineWidth = width;
          ctx.beginPath();
          // the window is 100 milliseconds long
          for (let x = 0; x <= w; x += 2) ctx.lineTo(x, mid - readShaft((x / w) * 0.1, hz, wait)[which] * lane * 0.34);
          ctx.stroke();
        };
        if (k) line(0, '--muted', [3, 6], 1.5);
        line(late, k ? '--amber' : '--sky', [], 2.5);
        ctx.setLineDash([]);
        ctx.fillStyle = token('--deep');
        ctx.font = `13px ${token('--font')}`;
        const name = k ? 'Second sensor, read late' : 'First sensor';
        ctx.fillRect(8, lane * k + 6, ctx.measureText(name).width + 12, 20);
        ctx.fillStyle = token('--muted');
        ctx.fillText(name, 14, lane * k + 20);
      });
    }
  };

  const wake = loop(root, (dt) => {
    const want = Number(delay.value) / 1000;
    late += (want - late) * Math.min(1, dt * 10);
    phase = (phase + dt * 0.35) % 1;
    draw();
    return !still.matches || Math.abs(want - late) > 1e-5;
  });
  const say = () => {
    const [ms, hz] = [Number(delay.value), Number(speed.value)];
    out('delay').textContent = `${ms.toFixed(1)} ms`;
    out('speed').textContent = `${hz} turns a second`;
    out('turned').textContent = `${Math.round(turnedMeanwhile(hz, ms / 1000))}°`;
    wake();
  };
  delay.addEventListener('input', say);
  speed.addEventListener('input', say);
  say();
}
