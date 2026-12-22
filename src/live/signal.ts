// Four simulated sensor channels, sampled together into ring buffers.
const RATE = 240; // samples per second, per channel
const SIZE = RATE * 4;

const RECIPES = [
  [[1.1, 0.5], [3.7, 0.25], [9, 0.1]],
  [[1.7, 0.45], [2.9, 0.3], [11, 0.08]],
  [[0.8, 0.4], [4.6, 0.3], [7.5, 0.12]],
  [[2.3, 0.5], [3.1, 0.2], [12, 0.1]],
];

export class Sensors {
  readonly rate = RATE;
  read = 0;
  private rings = RECIPES.map(() => new Float32Array(SIZE));
  private shakeUntil = -1;

  /** Take every sample due since the last call. All four channels share one clock. */
  sample(seconds: number) {
    const due = Math.min(SIZE, Math.round(seconds * RATE));
    for (let n = 0; n < due; n++) {
      const t = this.read / RATE;
      const left = this.shakeUntil - t;
      this.rings.forEach((ring, c) => {
        let v = (Math.random() - 0.5) * 0.08;
        for (const [hz, size] of RECIPES[c]) v += size * Math.sin(2 * Math.PI * hz * t + c);
        if (c === 2 && left > 0) v += Math.min(1, left) * 1.1 * Math.sin(2 * Math.PI * 17 * t);
        ring[this.read % SIZE] = v;
      });
      this.read++;
    }
  }

  shake() {
    this.shakeUntil = this.read / RATE + 2.2;
  }

  /** Channel value, `back` samples ago. */
  at(channel: number, back: number) {
    return this.rings[channel][(((this.read - 1 - Math.round(back)) % SIZE) + SIZE) % SIZE];
  }

  /** Average jump between samples over the last second: small when smooth, large when shaking. */
  roughness(channel: number) {
    let sum = 0;
    for (let i = 0; i < RATE; i++) sum += Math.abs(this.at(channel, i) - this.at(channel, i + 1));
    return sum / RATE;
  }
}
