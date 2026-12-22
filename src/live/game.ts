// The game around watch.ts: draws the four signals, takes the visitor's pick, explains the outcome.
import { RATE, Round } from './watch';

const SHOW = 6; // seconds visible while playing
const GIVE_UP = 20; // seconds after the fault starts

export function startGame(root: HTMLElement) {
  const picks = [...root.querySelectorAll<HTMLButtonElement>('[data-pick]')];
  const canvases = picks.map((b) => b.querySelector('canvas')!);
  const names = picks.map((b) => b.dataset.pick!.toLowerCase());
  const go = root.querySelector<HTMLButtonElement>('[data-go]')!;
  const give = root.querySelector<HTMLButtonElement>('[data-give]')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const out = (n: string) => root.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const css = getComputedStyle(root);
  const token = (n: string) => css.getPropertyValue(n).trim();
  const score = { rounds: 0, you: 0, model: 0 };

  let round = new Round();
  let playing = false;
  let clicked = -1; // when the visitor chose, in seconds
  let choice = -1;
  let last = 0;
  let owed = 0;

  const draw = () => {
    const over = choice >= 0 || clicked >= 0;
    const end = round.time;
    // afterwards, show the whole story of the round instead of the last few seconds
    const from = over ? Math.max(0, Math.min(round.startsAt - 2, end - SHOW)) : Math.max(0, end - SHOW);
    const span = over ? end - from : SHOW;
    canvases.forEach((canvas, i) => {
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const X = (t: number) => ((t - from) / span) * w;
      const { trace } = round.machines[i];
      if (over && i === round.failing && end > round.startsAt) {
        ctx.fillStyle = token('--raised');
        ctx.fillRect(X(round.startsAt), 0, w, h);
      }
      ctx.strokeStyle = !playing && !over ? token('--glyph-dim') : over && i === round.failing ? token('--amber') : token('--sky');
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = Math.floor(from * RATE); k < trace.length; k++) ctx.lineTo(X(k / RATE), h * 0.5 - Math.max(-1.4, Math.min(1.4, trace[k])) * h * 0.33);
      ctx.stroke();
      if (!over) return;
      // where the detector spoke up, and where the visitor did
      const mark = (t: number, label: string, y: number) => {
        const x = X(t);
        ctx.strokeStyle = token('--text');
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.font = `600 13px ${token('--font')}`;
        const tw = ctx.measureText(label).width;
        const left = x + 6 + tw > w ? x - tw - 6 : x + 6;
        ctx.fillStyle = token('--deep');
        ctx.fillRect(left - 3, y - 13, tw + 6, 18);
        ctx.fillStyle = token('--text');
        ctx.fillText(label, left, y);
      };
      if (i === round.watcher.flagged) mark(round.startsAt + round.modelTook, 'Detector', 16);
      if (i === choice) mark(clicked, 'You', h - 8);
    });
  };

  const secs = (n: number) => `${n.toFixed(1)} seconds`;

  const finish = (pick: number) => {
    playing = false;
    choice = pick;
    clicked = round.time;
    const bad = names[round.failing];
    const early = clicked < round.startsAt;
    const right = pick === round.failing && !early;
    // let the round run on, so the fault and the model's answer can be seen
    const until = Math.max(clicked, round.startsAt) + 4;
    while (round.time < until || (round.watcher.flagged < 0 && round.time < round.startsAt + GIVE_UP)) round.tick();
    const modelRight = round.watcher.flagged === round.failing && round.modelTook >= 0;
    const model = modelRight ? `The detector needed ${secs(round.modelTook)}.` : `The detector picked the ${names[round.watcher.flagged] ?? 'wrong machine'} and got it wrong. It is good, not perfect.`;
    const took = clicked - round.startsAt;

    if (pick < 0) status.textContent = `It was the ${bad}. ${model}`;
    else if (right) status.textContent = `You caught it: the ${bad}, ${secs(took)} after it started to fail. ${model}${modelRight && took < round.modelTook ? ' You beat it.' : ''}`;
    else if (early) status.textContent = `False alarm. Nothing had failed yet, so you stopped a healthy ${names[pick]}. The ${bad} was the one that failed later. ${model}`;
    else status.textContent = `Not that one. The ${names[pick]} was healthy, and the ${bad} was failing. ${model}`;

    if (pick >= 0) {
      score.rounds++;
      if (right) score.you++;
      if (modelRight) score.model++;
      out('rounds').textContent = String(score.rounds);
      out('you').textContent = String(score.you);
      out('model').textContent = String(score.model);
    }
    picks.forEach((b, i) => {
      b.disabled = true;
      b.classList.toggle('is-failing', i === round.failing);
    });
    give.hidden = true;
    go.hidden = false;
    go.textContent = go.dataset.again!;
    root.classList.add('is-over');
    go.focus({ preventScroll: true });
    draw();
  };

  const frame = (now: number) => {
    if (!playing) return;
    // a hidden tab pauses the round instead of skipping ahead
    owed += Math.min(0.1, (now - last) / 1000) * RATE;
    last = now;
    for (; owed >= 1; owed--) round.tick();
    if (round.time > round.startsAt + GIVE_UP) return finish(-1);
    draw();
    requestAnimationFrame(frame);
  };

  go.addEventListener('click', () => {
    round = new Round();
    playing = true;
    clicked = choice = -1;
    owed = 0;
    last = performance.now();
    picks.forEach((b) => {
      b.disabled = false;
      b.classList.remove('is-failing');
    });
    root.classList.remove('is-over');
    go.hidden = true;
    give.hidden = false;
    status.textContent = 'They all start healthy. Watch closely.';
    picks[0].focus({ preventScroll: true });
    requestAnimationFrame(frame);
  });
  picks.forEach((b, i) => b.addEventListener('click', () => playing && finish(i)));
  give.addEventListener('click', () => playing && finish(-1));

  // before the first round, show what healthy looks like
  while (round.time < 3.9) round.tick();
  picks.forEach((b) => (b.disabled = true));
  new ResizeObserver(draw).observe(canvases[0]);
  root.hidden = false;
  draw();
}
