# Design contract: Abhijeet Kumar portfolio (v5)

**Version 5, 22 Dec 2026.** The owner asked for: no plain/technical switch (it felt like an insult to visitors), experiments on a blog instead of the homepage, an opening that pulls people in, sections that show finished work interactively, motion elsewhere that differs from the opening, and a better toolbox and job match. v4 is in `.archive/v4-story`.

v4 history: v3 (light, photo-led) was rejected the same day: it read like a company's information page and nothing in it said developer. The owner wants a dark theme, developer elements, an animated story, and the focus on **full-stack developer + AI/ML engineer**. Still in force from v3: no pictures of people, no flowcharts, no AI slop. Copies of v2 and v3 are in `.archive` (git-ignored).

Tokens live in `src/styles/tokens.css`. Do not add a colour or typeface outside it; `scripts/check-built.mjs` enforces this. Facts come from the resume. Do not invent any.

## 1. Idea

**The page proves the skill.** Everything that moves is code running in the visitor's browser, and the scroll tells one story: a page loads, the server answers, the page draws, data arrives, a model learns from it.

## 2. The homepage, in order

| Section | What the visitor does | Motion |
|---|---|---|
| Opening (`opening.ts`) | Starts a jet engine, or scrolls, and flies through it to one sentence about the work | Characters on a canvas |
| Story (`story.ts`, `scenes.ts`) | Follows one page load: backend, frontend, data, model | Characters on a canvas |
| Full stack and cloud (`fullstack.ts`) | Publishes a headline, reads a live graph, sends visitors to serverless functions | Panels wipe open |
| RotoAI (`rotor.ts`) | Unbalances a rotor, turns it by dragging; each role adds the instruments built in it | A lit 3D model in WebGL, `machine.ts`: steel and blue paint while healthy, amber when strained |
| Projects (`projects.ts`, `ideas.ts`) | One working demo per project | Coloured cards stack while scrolling |
| Toolbox (`toolbox.ts`, `match.ts`) | Filters skills by where they were used, or pastes a job and the wall sorts itself | Words glide to new places |
| Blog, background, contact | Opens an experiment, asks the terminal | Small live previews |
| Footer (`footer.ts`), every page | Spins the engine up again by moving over it | The opening's engine (`fan.ts`) coasts to a stop |

Only the opening, the story and the footer, which closes the loop, use characters. Every other section moves in its own way.

## 3. Rules for demos

- Each one shows something the owner built. Experiments on ideas belong on the blog.
- Never show fake code, fake logs or fake output. Simulated data says so next to it. RotoAI demos say they are not RotoAI code or data.
- The climate demo uses public NASA and NOAA figures (`src/content/climate.ts`). The quiz asks five questions about me and ends in a route through the site (`src/content/quiz.ts`); every answer must be stated on the page its stop links to. "Used in" is found in `site.json`, never typed by hand.
- Skills that are not on the resume are listed openly in a job match. No percentage score. Nothing leaves the browser.
- Write one text for everybody: short, concrete, with the real tool names. Never sort visitors into technical and non-technical.

## 3a. Blog

Posts are Markdown files in `src/content/blog`. The front matter takes `title`, `description`, `date`, and optionally `demo` (`machines`, `physics` or `clock`) and `draft: true`. The demo sits above the text: play first, read after. Code shown under a post is cut from the file that runs, between `#region` markers.

**Wording rule from the owner:** never say alone, solo, sole engineer or one-person. Say "I work on" or "I built" for specific parts.

## 4. Look

- Dark only. `--ground` `#0b111b`, `--deep` `#070b12`, `--raised` `#131d2c`, `--line` `#26354b`.
- `--text` `#eaf0f7`, `--muted` `#9aabc0`, `--glyph-dim` `#3a4e6b` (canvas and borders only, too dark for text).
- `--sky` `#8dbde6` is signal and model. `--amber` `#ffa62b` is live: values, readings, the main button, focus.
- Mona Sans for reading, headings at weight 600 and width 92%. Monaspace Neon only for code, live values, the canvas and the terminal.
- Sentence case. No all-caps labels.

## 5. Floors

- Without JavaScript the page is complete text and images; the live panels and terminal do not appear.
- Reduced motion: the opening is a normal, still page; scenes switch without dissolving; cards and words do not glide. The network still trains.
- The stage stops when off screen or in a hidden tab, and training is limited to a few milliseconds a frame.

## 6. Pictures

The only picture is a real screenshot of this site (`src/assets/this-site.png`). No people, no stock photos.

## 7. Banned

Diagrams and flowcharts, neon glow, gradient text or buttons, glass blur, pill tags on plain text, icon cards, decorative 01/02/03, traffic-light window dots, invented numbers, em dashes, arrows on links.
