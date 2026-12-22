// A simulated rotor on two bearings. Add weight to it and it starts to whirl.
// Each role on the page adds its own instruments: a detector, four sensors, then a healthy twin.
import { loop, sharp, still, tokens } from './canvas';
import { createMachine } from './machine';


const TAU = Math.PI * 2;
const RATE = 120;
const SIZE = RATE * 5;
const SENSORS = ['Left bearing, vertical', 'Left bearing, horizontal', 'Right bearing, vertical', 'Right bearing, horizontal'];

export function startRotor(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-machine]')!;
  const paper = root.querySelector<HTMLCanvasElement>('[data-traces]')!;
  const slider = root.querySelector<HTMLInputElement>('input')!;
  const roles = [...root.querySelectorAll<HTMLButtonElement>('[data-role]')];
  const details = [...root.querySelectorAll<HTMLElement>('[data-detail]')];
  const state = root.querySelector<HTMLElement>('[data-out="state"]')!;
  const gap = root.querySelector<HTMLElement>('[data-out="gap"]')!;
  const token = tokens(root);
  let machine: ReturnType<typeof createMachine> = null;
  const start = () => {
    try {
      machine = createMachine(canvas, token);
    } catch {
      machine = null;
    }
    // without WebGL the traces and controls still work
    canvas.hidden = !machine;
  };
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', start);
  start();
  const rings = SENSORS.map(() => new Float32Array(SIZE));
  // how far the extra sensors and the twin have faded in
  let more = 1;
  let twin = 1;
  let strain = 0;
  let role = roles.length - 1;
  let read = 0;
  let owed = 0;
  let spin = 0;
  let wobble = 0; // how far the shaft is thrown out, 0 to 1
  let kick = 0;
  let yaw = 0.62;
  let pitch = 0.24;
  let aim = [yaw, pitch];
  let said = 0;

  const sample = () => {
    const t = read / RATE;
    const w = wobble + kick;
    rings.forEach((ring, c) => {
      const side = c < 2 ? 1 : 0.8;
      const turn = c % 2 ? Math.PI / 2 : 0; // the two directions are a quarter turn apart
      ring[read % SIZE] = w * side * Math.sin(TAU * 6 * t + turn) + 0.07 * Math.sin(TAU * 2.3 * t + c) + (Math.random() - 0.5) * 0.1;
    });
    read++;
  };
  const energy = (c: number) => {
    let sum = 0;
    for (let i = 1; i <= RATE; i++) sum += rings[c][(read - i + SIZE * 2) % SIZE] ** 2;
    return Math.sqrt(sum / RATE);
  };
  for (let i = 0; i < SIZE; i++) sample();
  const normal = energy(0); // what this machine is like when nothing is wrong

  const loud = (c: number) => energy(c) > normal * 3;

  /** The sensor traces under the machine. */
  const traces = () => {
    const { ctx, w, h } = sharp(paper);
    if (!w) return;
    const small = w < 700;
    const lane = h / (1 + 3 * more);
    const samples = Math.min(SIZE - 1, small ? RATE * 2.5 : RATE * 4);
    ctx.font = `${small ? 12 : 13}px ${token('--font')}`;
    SENSORS.forEach((name, c) => {
      const seen = c ? more : 1;
      if (seen < 0.05) return;
      const top = lane * c;
      ctx.globalAlpha = seen;
      ctx.strokeStyle = token('--line');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, top + 0.5);
      ctx.lineTo(w, top + 0.5);
      ctx.stroke();
      ctx.strokeStyle = token(loud(c) ? '--amber' : '--sky');
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const tall = Math.min(lane, 90) * 0.42;
      for (let i = 0; i < samples; i++) ctx.lineTo(w - (i / samples) * w, top + lane / 2 - Math.max(-1.1, Math.min(1.1, rings[c][(read - 1 - i + SIZE * 2) % SIZE])) * tall);
      ctx.stroke();
      const x = small ? 8 : 16;
      ctx.fillStyle = token('--deep');
      ctx.fillRect(0, top + 2, x + ctx.measureText(name).width + 10, lane - 4);
      ctx.fillStyle = token('--muted');
      ctx.fillText(name, x, top + 17);
    });
    ctx.globalAlpha = 1;
  };

  const tick = (dt: number) => {
    const ease = (from: number, to: number, speed: number) => from + (to - from) * Math.min(1, dt * speed);
    wobble = ease(wobble, (Number(slider.value) / 100) ** 1.3, 2.5);
    kick *= Math.exp(-dt * 1.6);
    if (kick < 0.002) kick = 0;
    if (!still.matches) spin += dt * 2.6;
    yaw = ease(yaw, aim[0], 5);
    pitch = ease(pitch, aim[1], 5);
    more = ease(more, role >= 1 ? 1 : 0, 5);
    twin = ease(twin, role >= 2 ? 1 : 0, 5);
    strain = ease(strain, loud(0) ? Math.min(1, 0.35 + wobble + kick) : 0, 4);
    owed += dt * RATE;
    for (; owed >= 1; owed--) sample();
    const thrown = Math.min(1, wobble + kick);
    machine?.({
      spin,
      whirl: [Math.cos(spin * 0.9) * thrown * 0.24, Math.sin(spin * 0.9) * thrown * 0.24],
      strain,
      twin: twin * Math.min(1, thrown * 3),
      probes: [1, more, more, more],
      yaw,
      pitch,
    });
    traces();
    said += dt;
    if (said > 0.25) {
      said = 0;
      const text = loud(0) ? 'Not normal' : 'Normal';
      if (state.textContent !== text) state.textContent = text;
      gap.textContent = `${Math.round(thrown * 100)}%`;
    }
  };
  const wake = loop(root, tick);

  const pick = (n: number) => {
    role = n;
    roles.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    details.forEach((d, i) => (d.hidden = i !== n));
    root.dataset.stage = String(n);
    wake();
  };
  roles.forEach((b, i) => b.addEventListener('click', () => pick(i)));
  slider.addEventListener('input', wake);

  // Drag to look around it. A tap without a drag knocks the shaft.
  let grip: { x: number; y: number; from: number[]; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    grip = { x: e.clientX, y: e.clientY, from: [...aim], moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grip) return;
    const [dx, dy] = [e.clientX - grip.x, e.clientY - grip.y];
    if (Math.hypot(dx, dy) > 5) grip.moved = true;
    aim = [grip.from[0] - dx * 0.006, Math.min(1.1, Math.max(0.04, grip.from[1] + dy * 0.005))];
  });
  canvas.addEventListener('pointerup', () => {
    if (grip && !grip.moved) kick = Math.min(1, kick + 0.7);
    grip = null;
  });
  canvas.addEventListener('pointercancel', () => (grip = null));
  root.classList.add('is-live');
  pick(role);
}
