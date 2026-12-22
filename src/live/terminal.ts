// A small shell over the site's own content.
import type site from '../content/site.json';
import { others, skills } from '../content/skills';
import { usedAt, where } from './match';

type Site = typeof site;
type Line = string | { text: string; href: string };

const commands = (s: Site): Record<string, { about: string; run: () => Line[] }> => ({
  help: {
    about: 'list the commands',
    run: () => Object.entries(commands(s)).map(([name, c]) => `${name.padEnd(12)}${c.about}`),
  },
  whoami: { about: 'who built this', run: () => [`${s.identity.name}. ${s.hero.lines.join(' ')}`, s.resumeSummary] },
  avionyz: { about: 'the platform I work on', run: () => [s.avionyz.summary, { text: 'Open avionyz.com', href: s.avionyz.links[0].url }] },
  rotoai: { about: 'the ML work', run: () => [s.rotoai.summary, ...s.rotoai.built.map((b) => `  ${b.title}`)] },
  projects: {
    about: 'projects and competitions',
    run: () => [...s.projects.rows.map((r) => `${r.name}${r.result ? `\n  ${r.result}` : ''}`), `${s.projects.win.name}\n  ${s.projects.win.result}`],
  },
  stack: { about: 'what I work with', run: () => s.toolbox.columns.map((c) => `${c.label}\n  ${c.items.join(', ')}`) },
  'git log': {
    about: 'work history, newest first',
    run: () => [
      `${s.avionyz.periodShort}\n  ${s.avionyz.name}, ${s.avionyz.role}`,
      ...[...s.rotoai.roles].reverse().map((r) => `${r.period}\n  RotoAI, ${r.title}`),
    ],
  },
  'explain ...': { about: 'what a skill is, and where I used it', run: () => explain('', s) },
  'curl ...': { about: 'call the JSON API', run: () => ['Try: curl /api/index.json'] },
  blog: { about: 'things you can play with', run: () => [{ text: 'Open the blog', href: '/blog' }] },
  resume: { about: 'open my resume', run: () => [{ text: 'Open the resume', href: '/resume' }] },
  email: { about: 'write to me', run: () => [{ text: s.identity.email, href: `mailto:${s.identity.email}` }] },
  github: { about: 'my code', run: () => [{ text: s.identity.github.label, href: s.identity.github.url }] },
  top: {
    about: 'play the story again',
    run: () => {
      scrollTo(0, 0);
      return [];
    },
  },
  clear: { about: 'empty the screen', run: () => [] },
});

const explain = (what: string, s: Site): Line[] => {
  if (!what) return ['Explain what? Try: explain docker'];
  const k = skills.find((x) => x.name.toLowerCase() === what) ?? skills.find((x) => x.find.test(what));
  if (k) return [`${k.name}: ${k.plain}`, `  ${where(k, usedAt(k, s))}`];
  const other = others.find(([, find]) => find.test(what));
  return [other ? `${other[0]} is not on my resume.` : `I have no explanation for "${what}".`];
};

/** Calls this site's own API and reports what came back. */
const curl = async (target: string): Promise<Line[]> => {
  const path = target.replace(location.origin, '').replace(/^(?!\/)/, '/').replace(/^(\/api\/[a-z]+)$/, '$1.json');
  if (!/^\/api\/[a-z]+\.json$/.test(path)) return ['This terminal only calls its own API. Try: curl /api/index.json'];
  const t0 = performance.now();
  try {
    const res = await fetch(path, { cache: 'no-store' });
    const body = await res.text();
    const line = `HTTP ${res.status}, ${(new Blob([body]).size / 1024).toFixed(1)} KB, ${Math.round(performance.now() - t0)} ms`;
    return res.ok ? [line, body.trim()] : [line, 'No such endpoint. Try: curl /api/index.json'];
  } catch {
    return ['The request did not get through. Check your connection and run it again.'];
  }
};

const aliases: Record<string, string> = { ls: 'projects', 'ls projects': 'projects', skills: 'stack', contact: 'email', about: 'whoami', cv: 'resume', history: 'git log', work: 'git log' };

export function startTerminal(root: HTMLElement, s: Site) {
  const form = root.querySelector('form')!;
  const input = root.querySelector<HTMLInputElement>('input')!;
  const screen = root.querySelector<HTMLElement>('[data-screen]')!;
  const all = commands(s);
  const past: string[] = [];
  let at = 0;

  const print = (line: Line, kind = '') => {
    const p = document.createElement('p');
    if (kind) p.className = kind;
    if (typeof line === 'string') p.textContent = line;
    else {
      const a = document.createElement('a');
      a.href = line.href;
      a.textContent = line.text;
      p.append(a);
    }
    screen.append(p);
  };

  const run = async (raw: string) => {
    const typed = raw.trim().toLowerCase();
    if (!typed) return;
    past.push(typed);
    at = past.length;
    if (typed === 'clear') {
      screen.replaceChildren();
      return;
    }
    print(`$ ${typed}`, 'cmd');
    if (typed.startsWith('sudo')) {
      print('You already have permission. Try: email');
    } else if (typed.startsWith('explain')) {
      explain(typed.slice(7).trim(), s).forEach((l) => print(l));
    } else if (typed.startsWith('curl')) {
      const slot = document.createElement('p');
      slot.textContent = '...';
      screen.append(slot);
      const lines = await curl(typed.slice(4).trim());
      slot.textContent = lines.join('\n');
      // start at the top of the answer, not the end of it
      screen.scrollTop = slot.offsetTop - screen.offsetTop - 40;
      return;
    } else {
      const found = all[aliases[typed] ?? typed];
      if (found) found.run().forEach((l) => print(l, typed === 'help' ? 'hang' : ''));
      else print(`I don't know "${typed}". Type help to see what works.`);
    }
    screen.scrollTop = screen.scrollHeight;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
    input.value = '';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = past[at] ?? '';
  });
  root.querySelectorAll<HTMLButtonElement>('[data-run]').forEach((b) => b.addEventListener('click', () => run(b.dataset.run!)));
  root.hidden = false;
  run('help');
}
