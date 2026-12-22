// The project deck: one working demo per project, and cards that stack as they scroll.
import { FIRST, co2, temperature } from '../content/climate';
import { loop, sharp, still, tokens } from './canvas';
import { correlation, findPlaces, makeQuestion, readMood } from './ideas';

export function startProjects(root: HTMLElement) {
  root.classList.add('is-live');
  climate(root.querySelector<HTMLElement>('[data-demo="climate"]')!);
  trip(root.querySelector<HTMLElement>('[data-demo="trip"]')!);
  tricks(root.querySelector<HTMLElement>('[data-demo="tricks"]')!);
  quiz(root.querySelector<HTMLElement>('[data-demo="quiz"]')!);
  mood(root.querySelector<HTMLElement>('[data-demo="mood"]')!);
  stack(root);
}

/** Each card sinks back a little as the next one slides over it. */
function stack(root: HTMLElement) {
  const cards = [...root.querySelectorAll<HTMLElement>('[data-card]')];
  const pinned = matchMedia('(min-width: 60em) and (min-height: 48em)');
  let due = false;
  const set = () => {
    due = false;
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      const on = next && pinned.matches && !still.matches;
      const covered = on ? 1 - (next.getBoundingClientRect().top - card.getBoundingClientRect().top) / card.offsetHeight : 0;
      const back = Math.min(1, Math.max(0, covered));
      card.style.setProperty('--back', back.toFixed(3));
    });
  };
  const ask = () => {
    if (!due) requestAnimationFrame(set);
    due = true;
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  set();
  // a covered card comes back to the front when something in it takes focus
  root.addEventListener('focusin', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
    if (!card || !pinned.matches || Number(card.style.getPropertyValue('--back')) < 0.1) return;
    const i = cards.indexOf(card);
    const first = cards[0].parentElement!.getBoundingClientRect().top + scrollY;
    const step = card.offsetHeight + parseFloat(getComputedStyle(root).rowGap || '0');
    scrollTo(0, first + i * step - parseFloat(getComputedStyle(card).top));
  });
}

function climate(el: HTMLElement) {
  const canvas = el.querySelector('canvas')!;
  const range = el.querySelector('input')!;
  const out = (n: string) => el.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const token = tokens(el);
  const n = temperature.length;
  const [low, high] = [Math.min(...temperature), Math.max(...temperature)];
  range.max = String(n - 1);
  range.value = String(n - 1);
  out('match').textContent = correlation(temperature, co2).toFixed(2);
  let grown = still.matches ? 1 : 0;
  let at = n - 1;

  const draw = (dt: number) => {
    grown = Math.min(1, grown + dt / 1.6);
    const { ctx, w, h } = sharp(canvas);
    const bar = w / n;
    const Y = (v: number) => h - 14 - ((v - co2[0]) / (co2[n - 1] - co2[0])) * (h - 28);
    temperature.forEach((t, i) => {
      const up = Math.min(1, Math.max(0, grown * 1.6 - (i / n) * 0.6));
      const ease = 1 - (1 - up) ** 3;
      const heat = (t - low) / (high - low);
      ctx.fillStyle = `color-mix(in oklab, ${token('--amber')} ${Math.round(heat * 100)}%, ${token('--line')})`;
      const tall = h * ease * (i === at ? 1 : 0.94);
      ctx.fillRect(i * bar, h - tall, Math.ceil(bar) - (bar > 6 ? 1 : 0), tall);
    });
    ctx.strokeStyle = token('--text');
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    co2.forEach((v, i) => i / n < grown && ctx.lineTo((i + 0.5) * bar, Y(v)));
    ctx.stroke();
    const x = (at + 0.5) * bar;
    ctx.fillStyle = token('--text');
    if (at / n < grown) {
      ctx.fillRect(x - 1, 0, 2, h);
      ctx.beginPath();
      ctx.arc(x, Y(co2[at]), 7, 0, Math.PI * 2);
      ctx.fill();
    }
    return grown < 1;
  };
  const wake = loop(canvas, draw);
  const read = (i: number) => {
    at = Math.min(n - 1, Math.max(0, i));
    range.value = String(at);
    const t = temperature[at];
    out('year').textContent = String(FIRST + at);
    out('temp').textContent = `${t > 0 ? '+' : t < 0 ? '\u2212' : ''}${Math.abs(t).toFixed(2)} °C`;
    out('co2').textContent = `${Math.round(co2[at])} ppm`;
    range.setAttribute('aria-valuetext', `${FIRST + at}: ${out('temp').textContent}, CO2 ${out('co2').textContent}`);
    wake();
  };
  range.addEventListener('input', () => read(Number(range.value)));
  const point = (e: PointerEvent) => read(Math.floor((e.offsetX / canvas.clientWidth) * n));
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  read(at);
}

function trip(el: HTMLElement) {
  const form = el.querySelector('form')!;
  const input = el.querySelector('input')!;
  const list = el.querySelector<HTMLElement>('[data-list]')!;
  const said = el.querySelector<HTMLElement>('[data-said]')!;
  const show = (move = true) => {
    const found = findPlaces(input.value);
    said.textContent = found.length ? '' : 'No note matches that. Try words like fort, beach, mountains, food, wildlife or quiet.';
    list.replaceChildren(
      ...found.map((p, i) => {
        const li = document.createElement('li');
        const [day, name, note, why] = ['span', 'b', 'p', 'span'].map((t) => document.createElement(t));
        day.textContent = `Day ${i + 1}`;
        name.textContent = p.name;
        note.textContent = p.note;
        why.textContent = `Matched on: ${p.on.join(', ')}`;
        why.className = 'why';
        li.append(day, name, note, why);
        if (move && !still.matches)
          li.animate([{ clipPath: 'inset(0 100% 0 0)', transform: 'translateX(-1.5rem)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], { duration: 650, delay: i * 110, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
        return li;
      }),
    );
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    show();
  });
  el.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) =>
    b.addEventListener('click', () => {
      input.value = b.dataset.ask!;
      show();
    }),
  );
  show(false);
}

function tricks(el: HTMLElement) {
  const all = [...el.querySelectorAll<HTMLButtonElement>('[data-trick]')];
  const out = el.querySelector<HTMLElement>('[data-found]')!;
  const reveal = el.querySelector<HTMLButtonElement>('[data-reveal]')!;
  const clock = el.querySelector<HTMLElement>('[data-clock]')!;
  const found = new Set<HTMLButtonElement>();
  const mark = (b: HTMLButtonElement) => {
    found.add(b);
    b.classList.add('is-found');
    b.querySelector<HTMLElement>('[data-why]')!.hidden = false;
  };
  const tell = () => {
    out.textContent = found.size === all.length ? 'You found all four.' : `${found.size} of ${all.length} found`;
    reveal.hidden = found.size === all.length;
  };
  all.forEach((b) =>
    b.addEventListener('click', () => {
      mark(b);
      tell();
    }),
  );
  reveal.addEventListener('click', () => {
    all.forEach(mark);
    out.textContent = 'All four, marked.';
    reveal.hidden = true;
  });
  // the fake countdown quietly starts over, which is the trick
  let left = 299;
  setInterval(() => {
    if (document.hidden || still.matches) return;
    left = left <= 240 ? 299 : left - 1;
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }, 1000);
}

function quiz(el: HTMLElement) {
  const lines: string[] = JSON.parse(el.dataset.lines!);
  const text = el.querySelector<HTMLElement>('[data-question]')!;
  const options = el.querySelector<HTMLElement>('[data-options]')!;
  const said = el.querySelector<HTMLElement>('[data-said]')!;
  const next = el.querySelector<HTMLButtonElement>('[data-next]')!;
  let at = 0;
  const ask = (focus = false) => {
    const q = makeQuestion(lines[at++ % lines.length])!;
    const blank = document.createElement('mark');
    blank.textContent = '?';
    text.replaceChildren(q.before, blank, q.after);
    said.textContent = '';
    next.hidden = true;
    options.replaceChildren(
      ...q.options.map((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o;
        b.addEventListener('click', () => {
          const right = o === q.answer;
          blank.textContent = q.answer;
          blank.classList.add('is-in');
          options.querySelectorAll('button').forEach((x) => {
            x.disabled = true;
            x.classList.toggle('is-right', x.textContent === q.answer);
            x.classList.toggle('is-wrong', x === b && !right);
          });
          said.textContent = right ? 'Right.' : `It was ${q.answer}.`;
          next.hidden = false;
          next.focus({ preventScroll: true });
        });
        return b;
      }),
    );
    if (focus) options.querySelector('button')!.focus({ preventScroll: true });
  };
  next.addEventListener('click', () => ask(true));
  ask();
}

function mood(el: HTMLElement) {
  const text = el.querySelector('textarea')!;
  const read = el.querySelector<HTMLElement>('[data-read]')!;
  const needle = el.querySelector<HTMLElement>('[data-needle]')!;
  const said = el.querySelector<HTMLElement>('[data-said]')!;
  const show = () => {
    const { parts, mood: m } = readMood(text.value);
    read.replaceChildren(
      ...parts.map(({ part, score }) => {
        const s = document.createElement('span');
        s.textContent = part;
        if (score) s.className = score > 0 ? 'good' : 'bad';
        return s;
      }),
    );
    needle.style.setProperty('--at', m.toFixed(3));
    said.textContent = Math.abs(m) < 0.12 ? 'Neutral' : `${Math.abs(m) > 0.6 ? 'Very ' : ''}${m > 0 ? 'positive' : 'negative'}`.replace(/^./, (c) => c.toUpperCase());
  };
  text.addEventListener('input', show);
  el.querySelectorAll<HTMLButtonElement>('[data-say]').forEach((b) =>
    b.addEventListener('click', () => {
      text.value = b.dataset.say!;
      show();
    }),
  );
  show();
}
