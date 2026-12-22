// A short word list for the review scorer: how good or bad each word usually is, from -3 to 3.
export const moods: Record<string, number> = {
  love: 3, loved: 3, amazing: 3, excellent: 3, perfect: 3, brilliant: 3, fantastic: 3, best: 3, wonderful: 3, awesome: 3,
  great: 2, good: 2, happy: 2, beautiful: 2, fast: 2, reliable: 2, comfortable: 2, impressive: 2, recommend: 2, easy: 2, solid: 2, smooth: 2, enjoy: 2, enjoyed: 2, bright: 2, sturdy: 2, quick: 2,
  nice: 1, fine: 1, decent: 1, okay: 1, cheap: 1, light: 1, works: 1, useful: 1, clear: 1, sharp: 1, quiet: 1,
  slow: -2, bad: -2, poor: -2, broken: -3, broke: -3, noisy: -2, loud: -1, heavy: -1, expensive: -1, overpriced: -2, disappointing: -2, disappointed: -2, late: -1, cracked: -2, faulty: -3, laggy: -2, weak: -2, uncomfortable: -2, flimsy: -2, hot: -1, problem: -1, problems: -1, refund: -2, waste: -3, annoying: -2, confusing: -2, dies: -2, died: -3, stopped: -2,
  hate: -3, hated: -3, terrible: -3, awful: -3, worst: -3, useless: -3, horrible: -3,
};
export const flips = new Set(['not', 'no', 'never', "isn't", "wasn't", "don't", "doesn't", "didn't", "won't", "can't", 'hardly']);
export const boosts = new Set(['very', 'really', 'so', 'extremely', 'super', 'too', 'absolutely']);
