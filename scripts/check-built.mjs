#!/usr/bin/env node
// Gates 2 and 3 from the build plan (section 9.4), run against the built site in dist/.
//   Gate 2: banned CSS patterns must have zero hits.
//   Gate 3: every colour is one of the DESIGN.md tokens; every font-family is Mona Sans or Monaspace Neon
//           (or its metric-matched fallback alias, or a generic keyword).
// Also lists the open owner items (ownerTodos in src/content/site.json). Reads files only. Exit 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
if (!fs.existsSync(DIST)) {
  console.error('check-built: dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

const TOKENS = {
  '#0b111b': '--ground',
  '#070b12': '--deep',
  '#131d2c': '--raised',
  '#26354b': '--line',
  '#3a4e6b': '--glyph-dim',
  '#9aabc0': '--muted',
  '#eaf0f7': '--text',
  '#8dbde6': '--sky',
  '#ffa62b': '--amber',
};

const FAMILIES = new Set([
  'mona sans variable',
  'mona sans fallback',
  'sans-serif',
  'monaspace neon',
  'courier new',
  'monospace',
  'inherit',
]);

const BANNED = [
  ['backdrop-filter', /backdrop-filter/i],
  ['background-clip: text', /background-clip\s*:\s*text/i],
  ['border-radius: 999', /border-radius\s*:\s*999/i],
  ['text-transform: uppercase', /text-transform\s*:\s*uppercase/i],
  ['tracked-out letter-spacing', /letter-spacing\s*:\s*[.\d]/i],
  ['filter: blur', /filter\s*:\s*[^;}]*blur\(/i],
  ['scroll-behavior: smooth', /scroll-behavior\s*:\s*smooth/i],
];

const NAMED =
  /(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow)\s*:\s*[^;}]*\b(white|black|red|blue|green|yellow|orange|purple|pink|gr[ae]y|silver|navy|teal|gold|indigo|violet)\b/gi;

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};

const files = walk(DIST);
const failures = [];
const todos = JSON.parse(fs.readFileSync('src/content/site.json', 'utf8')).ownerTodos;
const seenColours = new Map();
const seenFamilies = new Set();
const fail = (file, msg) => failures.push(`${path.relative(DIST, file)}: ${msg}`);

const expand = (hex) => {
  let h = hex.slice(1).toLowerCase();
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  return '#' + h;
};

function checkCss(file, css) {
  for (const [name, re] of BANNED) if (re.test(css)) fail(file, `banned CSS: ${name}`);

  for (const m of css.matchAll(/cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/g))
    if (+m[2] > 1 || +m[4] > 1 || +m[2] < 0 || +m[4] < 0) fail(file, `cubic-bezier with overshoot: ${m[0]}`);

  // translucent tints must be color-mix() over tokens; every other colour function is out
  for (const m of css.matchAll(/(?<![-\w])(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)/gi))
    fail(file, `colour function outside the tokens: ${m[0]}`);
  for (const m of css.matchAll(NAMED)) fail(file, `named colour: ${m[1]}`);

  // unicode-range values look like hex colours to a naive scan; drop them first
  const noRanges = css.replace(/unicode-range\s*:[^;}]+/gi, '');
  for (const m of noRanges.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const hex = expand(m[0]);
    if (hex === '#00000000') continue; // the minifier's spelling of "transparent"
    seenColours.set(hex, (seenColours.get(hex) ?? 0) + 1);
    if (!TOKENS[hex]) fail(file, `colour not in the DESIGN.md tokens: ${m[0]}`);
  }

  // font-family declarations, and the --font-* tokens they point at
  for (const m of css.matchAll(/(?:font-family|--font(?:-[\w-]+)?)\s*:\s*([^;}]+)/gi)) {
    for (const raw of m[1].split(',')) {
      const name = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
      if (!name || name.startsWith('var(')) continue;
      seenFamilies.add(name);
      if (!FAMILIES.has(name)) fail(file, `font-family not in the contract: ${raw.trim()}`);
    }
  }
}

for (const file of files) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.css') {
    checkCss(file, fs.readFileSync(file, 'utf8'));
  } else if (ext === '.html' || ext === '.svg') {
    const html = fs.readFileSync(file, 'utf8');
    for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) checkCss(file, m[1]);
    for (const m of html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) checkCss(file, m[1]);
    // presentation attributes and meta colours
    for (const m of html.matchAll(/\s(?:fill|stroke|color|content|stop-color)\s*=\s*"(#[0-9a-fA-F]{3,8})"/g)) {
      const hex = expand(m[1]);
      seenColours.set(hex, (seenColours.get(hex) ?? 0) + 1);
      if (!TOKENS[hex]) fail(file, `colour attribute not in the DESIGN.md tokens: ${m[1]}`);
    }
    if (ext === '.html') {
      const visible = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, '');
      if (/TODO/.test(visible)) fail(file, 'TODO note visible on the page');
      if (/[—]/.test(visible)) fail(file, 'em dash in page text');
      if (/[→⟶➜➔]/.test(visible)) fail(file, 'arrow glyph in page text');
    }
  }
}

console.log(`check-built: ${files.length} files in dist/`);
console.log(
  `  colours used: ${[...seenColours.keys()].map((h) => `${h} ${TOKENS[h] ?? '(NOT A TOKEN)'}`).join(', ') || 'none'}`,
);
console.log(`  font families used: ${[...seenFamilies].join(', ') || 'none'}`);

if (todos.length) {
  console.log(`\n  ${todos.length} open owner items before launch:`);
  for (const t of [...new Set(todos)]) console.log(`    ${t}`);
}

if (failures.length) {
  console.error(`\ncheck-built: ${failures.length} failure(s)`);
  for (const f of [...new Set(failures)]) console.error(`  ${f}`);
  process.exit(1);
}
console.log('\ncheck-built: gates 2 and 3 pass');
