// Four simulated machines. One starts to fail. The watcher has to notice which.
export const RATE = 120; // samples per second
const LEARN = 3; // seconds the watcher spends learning what normal is

export class Machine {
  trace: number[] = [];
  private hum: number;
  private wobble: number;
  private noise: number;
  private rand: () => number;

  constructor(noisy: boolean, rand: () => number) {
    this.rand = rand;
    this.hum = 0.7 + rand() * 0.8;
    this.wobble = 2 + rand() * 1.4;
    this.noise = noisy ? 0.34 : 0.1; // one machine is always rough, and that is fine
  }

  /** `fault` is how far the damage has gone, from 0 (healthy) upwards. */
  tick(fault: number) {
    const t = this.trace.length / RATE;
    const normal = 0.42 * Math.sin(6.28 * this.hum * t) + 0.2 * Math.sin(6.28 * this.wobble * t);
    const damage = fault * Math.sin(6.28 * 19 * t);
    this.trace.push(normal + damage + (this.rand() - 0.5) * this.noise);
  }
}

// #region watcher
export class Watcher {
  flagged = -1;
  private normal: { mean: number; spread: number }[] = [];
  private strikes = [0, 0, 0, 0];

  look(machines: Machine[]) {
    const now = machines[0].trace.length;
    if (this.flagged >= 0 || now % 12 || now < LEARN * RATE) return;

    machines.forEach((m, i) => {
      // Learn what normal looks like for this machine, not for machines in general.
      if (!this.normal[i]) {
        const past = [];
        for (let end = RATE; end <= now; end += 12) past.push(roughness(m.trace, end));
        const mean = past.reduce((a, b) => a + b) / past.length;
        const spread = Math.sqrt(past.reduce((a, b) => a + (b - mean) ** 2, 0) / past.length);
        this.normal[i] = { mean, spread: Math.max(spread, mean * 0.06) };
      }

      // Flag it once it has been far from its own normal four looks in a row.
      const { mean, spread } = this.normal[i];
      const far = (roughness(m.trace, now) - mean) / spread > 4;
      this.strikes[i] = far ? this.strikes[i] + 1 : 0;
      if (this.strikes[i] === 4 && this.flagged < 0) this.flagged = i;
    });
  }
}

/** Average jump between neighbouring samples over the last second. */
function roughness(trace: number[], end: number) {
  let sum = 0;
  for (let i = end - RATE + 1; i < end; i++) sum += Math.abs(trace[i] - trace[i - 1]);
  return sum / RATE;
}
// #endregion watcher

/** One round of the game. It moves in fixed steps, so it can be fast-forwarded. */
export class Round {
  machines: Machine[];
  watcher = new Watcher();
  failing: number;
  startsAt: number;
  modelTook = -1;

  constructor(rand: () => number = Math.random) {
    const noisy = Math.floor(rand() * 4);
    this.failing = (noisy + 1 + Math.floor(rand() * 3)) % 4;
    this.startsAt = LEARN + 1 + rand() * 4;
    this.machines = [0, 1, 2, 3].map((i) => new Machine(i === noisy, rand));
  }

  get time() {
    return this.machines[0].trace.length / RATE;
  }

  tick() {
    const since = Math.max(0, this.time - this.startsAt);
    this.machines.forEach((m, i) => m.tick(i === this.failing ? Math.min(0.9, since * 0.035) : 0));
    this.watcher.look(this.machines);
    if (this.watcher.flagged >= 0 && this.modelTook < 0) this.modelTook = this.time - this.startsAt;
  }
}
