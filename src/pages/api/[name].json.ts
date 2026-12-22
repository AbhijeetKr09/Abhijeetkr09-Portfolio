// A small read-only JSON API, written out at build time from the same content the pages use.
import type { APIRoute } from 'astro';
import site from '../../content/site.json';
import { skills } from '../../content/skills';
import { usedAt } from '../../live/match';

const { identity, avionyz, rotoai, projects } = site;

const data: Record<string, unknown> = {
  index: { endpoints: ['profile', 'experience', 'projects', 'skills'].map((n) => `/api/${n}.json`) },
  profile: { name: identity.name, focus: site.hero.lines, summary: site.resumeSummary, email: identity.email, github: identity.github.url, linkedin: identity.linkedin.url },
  experience: [
    ...[...rotoai.roles].reverse().map((r) => ({ at: rotoai.nameLong, title: r.title, period: r.period, stack: r.stack.split(', ') })),
    { at: avionyz.name, title: avionyz.role, period: avionyz.periodShort, url: avionyz.links[0].url, stack: avionyz.stack },
  ],
  projects: [...projects.rows.map((r) => ({ name: r.name, what: r.what, stack: r.stack.split(', '), result: r.result || null })), projects.win],
  skills: skills.map((k) => ({ name: k.name, meaning: k.plain, usedIn: usedAt(k, site) })),
};

export const getStaticPaths = () => Object.keys(data).map((name) => ({ params: { name } }));

export const GET: APIRoute = ({ params }) => new Response(JSON.stringify(data[params.name!], null, 2), { headers: { 'content-type': 'application/json; charset=utf-8' } });
