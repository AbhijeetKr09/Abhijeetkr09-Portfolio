// Reads a job description and finds its technical skills on the resume. Runs only in the browser.
import type site from '../content/site.json';
import { others, skills, type Skill } from '../content/skills.ts';

type Site = typeof site;

/** Where a skill shows up in the work itself, not just in a list. */
export function usedAt(skill: Skill, s: Site) {
  const places: [string, string][] = [
    ['Full stack', s.fullstack.stack],
    ['RotoAI', s.rotoai.roles.map((r) => [r.stack, ...r.bullets].join(' ')).join(' ')],
    ...s.projects.rows.map((r): [string, string] => [r.name, [r.kind, r.what, r.stack].join(' ')]),
  ];
  return places.filter(([, text]) => skill.find.test(text)).map(([name]) => name);
}

export function check(text: string, s: Site) {
  return {
    have: skills.filter((k) => k.find.test(text)).map((k) => ({ ...k, at: usedAt(k, s) })),
    missing: others.filter(([, find]) => find.test(text)).map(([name]) => name),
  };
}

export const where = (skill: Skill, at: string[]) => skill.note ?? (at.length ? `Used in ${at.map((p) => (p === 'Full stack' ? 'my full-stack work' : p)).join(', ').replace(/, ([^,]*)$/, ' and $1')}` : 'On my skills list');
