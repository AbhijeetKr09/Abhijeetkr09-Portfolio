// The wall of skills. Filter it by where a skill was used, or paste a job and it sorts itself.
import type site from '../content/site.json';
import { still } from './canvas';
import { check, where } from './match';

type Site = typeof site;

export function startToolbox(root: HTMLElement, s: Site) {
  const wall = root.querySelector<HTMLElement>('[data-wall]')!;
  const items = [...wall.children] as HTMLElement[];
  const form = root.querySelector('form')!;
  const text = root.querySelector('textarea')!;
  const count = root.querySelector<HTMLElement>('[data-count]')!;
  const line = root.querySelector<HTMLElement>('[data-line]')!;
  const missing = root.querySelector<HTMLElement>('[data-missing]')!;
  const detail = root.querySelector<HTMLElement>('[data-detail]')!;
  const copy = root.querySelector<HTMLButtonElement>('[data-copy]')!;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear]')!;
  const said = root.querySelector<HTMLElement>('[data-said]')!;
  const filters = [...root.querySelectorAll<HTMLButtonElement>('[data-place]')];
  const resting = { count: count.textContent!, line: line.textContent!, detail: detail.textContent! };
  const nameOf = (li: HTMLElement) => li.dataset.skill!;
  let summary = '';

  /** Lights up the chosen skills, moves them to the front, and glides every word to its new place. */
  const arrange = (chosen: Set<string> | null) => {
    const before = items.map((li) => li.getBoundingClientRect());
    items.forEach((li) => {
      li.classList.toggle('is-lit', !!chosen?.has(nameOf(li)));
      li.classList.toggle('is-dim', !!chosen && !chosen.has(nameOf(li)));
    });
    wall.append(...(chosen ? [...items.filter((li) => chosen.has(nameOf(li))), ...items.filter((li) => !chosen.has(nameOf(li)))] : items));
    if (still.matches) return;
    items.forEach((li, i) => {
      const now = li.getBoundingClientRect();
      const [dx, dy, k] = [before[i].left - now.left, before[i].top - now.top, before[i].height / now.height];
      li.getAnimations().forEach((a) => a.cancel());
      li.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: 'none' }], { duration: 800, delay: (i % 11) * 14, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
    });
  };

  const press = (b: HTMLButtonElement | null) => filters.forEach((f) => f.setAttribute('aria-pressed', String(f === b)));
  const pick = (li: HTMLElement | null) => {
    items.forEach((x) => x.classList.toggle('is-picked', x === li));
    if (!li) {
      detail.textContent = resting.detail;
      return;
    }
    const name = document.createElement('b');
    name.textContent = `${nameOf(li)}. `;
    const at = document.createElement('span');
    at.textContent = ` ${li.dataset.where}.`;
    detail.replaceChildren(name, li.dataset.plain!, at);
  };

  const rest = () => {
    count.textContent = resting.count;
    line.textContent = resting.line;
    missing.textContent = said.textContent = '';
    copy.hidden = clear.hidden = true;
    press(filters[0]);
    pick(null);
    arrange(null);
  };

  const run = () => {
    const found = check(text.value, s);
    const total = found.have.length + found.missing.length;
    if (!text.value.trim() || !total) {
      rest();
      said.textContent = text.value.trim() ? 'I found no technical skills in that text. Try the requirements part of the job.' : 'Paste a job description first, or try a sample.';
      return;
    }
    count.textContent = `${found.have.length} of ${total}`;
    line.textContent = `technical ${total === 1 ? 'skill' : 'skills'} in that job ${found.have.length === 1 ? 'is' : 'are'} on my resume.`;
    missing.textContent = found.missing.length ? `Not on it: ${found.missing.join(', ')}.` : '';
    said.textContent = '';
    copy.hidden = !found.have.length;
    clear.hidden = false;
    press(null);
    pick(null);
    arrange(new Set(found.have.map((k) => k.name)));
    summary = [
      `${s.identity.name}: ${found.have.length} of ${total} technical skills in this job are on the resume.`,
      '',
      ...found.have.map((k) => `- ${k.name}: ${where(k, k.at).replace(' my ', ' the ')}`),
      ...(found.missing.length ? ['', `Not on the resume: ${found.missing.join(', ')}`] : []),
      '',
      `Email: ${s.identity.email}`,
    ].join('\n');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run();
    // on a phone the answer is below the form
    if (innerWidth < 960 && !clear.hidden) count.scrollIntoView({ block: 'start' });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-sample]').forEach((b) =>
    b.addEventListener('click', () => {
      text.value = s.match.samples[Number(b.dataset.sample)].text;
      form.requestSubmit();
    }),
  );
  clear.addEventListener('click', () => {
    text.value = '';
    rest();
    text.focus({ preventScroll: true });
  });
  filters.forEach((b) =>
    b.addEventListener('click', () => {
      const place = b.dataset.place!;
      rest();
      if (!place) return;
      press(b);
      arrange(new Set(items.filter((li) => li.dataset.at!.split('|').includes(place)).map(nameOf)));
    }),
  );
  wall.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest('li');
    if (li) pick(li);
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(summary);
      said.textContent = 'Summary copied. Paste it into an email or a note.';
    } catch {
      said.textContent = 'Could not copy it. Your browser blocked the clipboard.';
    }
  });

  root.classList.add('is-live');
  // the words rise into place the first time the wall is seen
  if (!still.matches) {
    wall.classList.add('is-waiting');
    new IntersectionObserver(
      ([e], watch) => {
        if (!e.isIntersecting) return;
        watch.disconnect();
        wall.classList.remove('is-waiting');
        items.forEach((li, i) =>
          li.animate([{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(70%)' }, { clipPath: 'inset(-10% -10% -20% -10%)', transform: 'none' }], { duration: 750, delay: ((i * 17) % items.length) * 16, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }),
        );
      },
      { threshold: 0.15 },
    ).observe(wall);
  }
}
