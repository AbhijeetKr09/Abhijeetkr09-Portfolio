// The logic behind the project demos, kept apart from the page so it can be tested on its own.
import { places } from '../content/places.ts';
import { boosts, flips, moods } from '../content/moods.ts';

/** Pearson correlation. */
export function correlation(a: number[], b: number[]) {
  const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((x, i) => {
    ab += (x - ma) * (b[i] - mb);
    aa += (x - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  });
  return ab / Math.sqrt(aa * bb);
}

/* Trip search: the retrieval half of RAG, scored by how rare each shared word is. */
const SKIP = new Set('a an and the of in on at to for with by from i we me my is are it its some very want would like go going trip days day place places somewhere good best their that this plus then'.split(' '));
const SAME: Record<string, string> = { calm: 'quiet', peaceful: 'quiet', relax: 'quiet', relaxing: 'quiet', sea: 'beach', island: 'beach', hill: 'mountain', trek: 'mountain', trekking: 'mountain', hiking: 'mountain', eat: 'food', eating: 'food', meal: 'food', seafood: 'food', kebab: 'food', biryani: 'food', palace: 'fort', tiger: 'wildlife', rhino: 'wildlife', animal: 'wildlife', safari: 'wildlife', history: 'history', ruin: 'history', party: 'nightlife', parties: 'nightlife', snowy: 'snow', temple: 'temple' };
export const stems = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? [])
    .filter((w) => w.length > 2 && !SKIP.has(w))
    .map((w) => (w.length > 4 && w.endsWith('es') && /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .map((w) => SAME[w] ?? w);

const shelf = places.map(([name, note]) => ({ name, note, words: new Set(stems(`${name} ${note}`)) }));

export function findPlaces(query: string, n = 3) {
  const asked = [...new Set(stems(query))];
  return shelf
    .map((p) => {
      const on = asked.filter((w) => p.words.has(w));
      const score = on.reduce((sum, w) => sum + Math.log(1 + shelf.length / shelf.filter((q) => q.words.has(w)).length), 0);
      return { ...p, on, score: score / Math.sqrt(p.words.size) };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

/** Splits a review into pieces and scores each word. "not good" counts as bad. */
export function readMood(text: string) {
  let flip = 0;
  let boost = 1;
  let total = 0;
  const parts = (text.match(/[\p{L}']+|[^\p{L}']+/gu) ?? []).map((part) => {
    const w = part.toLowerCase().replace(/’/g, "'");
    if (/[.!?;]/.test(part)) flip = 0;
    if (flips.has(w)) {
      flip = 3;
      return { part, score: 0 };
    }
    if (boosts.has(w)) {
      boost = 1.5;
      return { part, score: 0 };
    }
    let score = (Object.hasOwn(moods, w) ? moods[w] : 0) * boost;
    if (score && flip > 0) score *= -0.75;
    if (/\p{L}/u.test(part)) {
      flip--;
      boost = 1;
    }
    total += score;
    return { part, score };
  });
  return { parts, mood: Math.tanh(total / 5) };
}

/* Quiz: find a number in a sentence, blank it out, and invent three believable wrong answers. */
// (not years, and not names such as Route 53)
const NUMBER = /(?<![\w.$~]|Route )(?!(?:19|20)\d\d\b)([~$]?)(\d[\d,]*)(k\+|%|\+)?(?![\w.-]*\d|[A-Za-z])/;
export interface Question {
  before: string;
  after: string;
  answer: string;
  options: string[];
}
export function makeQuestion(sentence: string, rand: () => number = Math.random): Question | null {
  const m = sentence.match(NUMBER);
  if (!m || m.index === undefined) return null;
  const [answer, lead, digits, tail = ''] = m;
  const n = Number(digits.replace(/,/g, ''));
  const show = (v: number) => `${lead}${v.toLocaleString('en')}${tail}`;
  const wrong = new Set<number>();
  const cap = tail === '%' ? 99 : Infinity;
  const scales = n < 12 ? [] : [0.35, 0.5, 0.65, 0.8, 1.3, 1.6, 2, 3];
  const pool = n < 12 ? [1, 2, 3, 4, 5, 6, 8, 10, 12] : scales.map((k) => (n * k > 40 ? Math.round((n * k) / 5) * 5 : Math.round(n * k)));
  const usable = [...new Set(pool)].filter((v) => v !== n && v > 0 && v <= cap);
  while (wrong.size < 3 && usable.length) wrong.add(usable.splice(Math.floor(rand() * usable.length), 1)[0]);
  const options = [n, ...wrong].sort((a, b) => a - b).map(show);
  return { before: sentence.slice(0, m.index), after: sentence.slice(m.index + answer.length), answer: show(n), options };
}
