// A small physics-informed neural network, written from scratch. No ML library.
// It learns how a damped vibration moves from a few noisy readings taken early on,
// plus one rule it must obey everywhere: u'' + 2·Z·W·u' + W²·u = 0.
// This file is what runs in the browser, and the page prints it as is.

export const W = 18; // natural frequency
export const Z = 0.1; // damping
const UNITS = 40;

const wd = W * Math.sqrt(1 - Z * Z);
export const truth = (t: number) => Math.exp(-Z * W * t) * (Math.cos(wd * t) + ((Z * W) / wd) * Math.sin(wd * t));

export type Reading = [t: number, u: number];

export class Pinn {
  epoch = 0;
  dataError = 1;
  physicsError = 1;
  // one hidden layer: u(t) = sum of v · tanh(a·t + b)
  private p = new Float64Array(UNITS * 3);
  private g = new Float64Array(UNITS * 3);
  private m = new Float64Array(UNITS * 3);
  private s = new Float64Array(UNITS * 3);

  readings: Reading[];
  usePhysics: boolean;

  constructor(readings: Reading[], usePhysics = true, rand: () => number = Math.random) {
    this.readings = readings;
    this.usePhysics = usePhysics;
    for (let i = 0; i < UNITS; i++) {
      const a = (rand() * 2 - 1) * 26;
      this.p[i] = (rand() * 2 - 1) * 0.3;
      this.p[UNITS + i] = a;
      this.p[2 * UNITS + i] = -a * rand();
    }
  }

  predict(t: number) {
    let u = 0;
    for (let i = 0; i < UNITS; i++) u += this.p[i] * Math.tanh(this.p[UNITS + i] * t + this.p[2 * UNITS + i]);
    return u;
  }

  // #region step
  step(rate = 0.01) {
    const { p, g } = this;
    g.fill(0);

    // 1. Match the sensor readings.
    let data = 0;
    for (const [t, u] of this.readings) {
      const miss = this.predict(t) - u;
      data += miss * miss;
      for (let i = 0; i < UNITS; i++) {
        const T = Math.tanh(p[UNITS + i] * t + p[2 * UNITS + i]);
        const slope = p[i] * (1 - T * T);
        g[i] += miss * T;
        g[UNITS + i] += miss * slope * t;
        g[2 * UNITS + i] += miss * slope;
      }
    }

    // 2. Obey the physics, including where there are no readings.
    let physics = 0;
    const POINTS = 40;
    for (let k = 0; this.usePhysics && k <= POINTS; k++) {
      const t = k / POINTS;
      const miss = this.residual(t);
      physics += miss * miss;
      this.pushResidual(t, miss * 0.1);
    }

    this.dataError = data / this.readings.length;
    this.physicsError = physics / (POINTS + 1);
    this.adam(rate);
    this.epoch++;
  }
  // #endregion step

  /** How far the network breaks the vibration rule at time t, scaled by W². */
  private residual(t: number) {
    const { p } = this;
    let r = 0;
    for (let i = 0; i < UNITS; i++) {
      const a = p[UNITS + i] / W;
      const T = Math.tanh(p[UNITS + i] * t + p[2 * UNITS + i]);
      const T1 = 1 - T * T;
      r += p[i] * (a * a * -2 * T * T1 + 2 * Z * a * T1 + T);
    }
    return r;
  }

  private pushResidual(t: number, miss: number) {
    const { p, g } = this;
    for (let i = 0; i < UNITS; i++) {
      const a = p[UNITS + i] / W;
      const T = Math.tanh(p[UNITS + i] * t + p[2 * UNITS + i]);
      const T1 = 1 - T * T;
      const T2 = -2 * T * T1;
      const T3 = -2 * T1 * T1 + 4 * T * T * T1;
      const inner = a * a * T3 + 2 * Z * a * T2 + T1;
      g[i] += miss * (a * a * T2 + 2 * Z * a * T1 + T);
      g[UNITS + i] += miss * p[i] * (inner * t + (2 * a * T2 + 2 * Z * T1) / W);
      g[2 * UNITS + i] += miss * p[i] * inner;
    }
  }

  private adam(rate: number) {
    const { p, g, m, s } = this;
    const n = this.epoch + 1;
    for (let i = 0; i < p.length; i++) {
      m[i] = 0.9 * m[i] + 0.1 * g[i];
      s[i] = 0.999 * s[i] + 0.001 * g[i] * g[i];
      const lr = i < UNITS ? rate : rate * 6;
      p[i] -= (lr * (m[i] / (1 - 0.9 ** n))) / (Math.sqrt(s[i] / (1 - 0.999 ** n)) + 1e-8);
    }
  }
}

/** Ten noisy readings from the first 40% of the window. The rest is unseen. */
export const takeReadings = (rand: () => number = Math.random): Reading[] =>
  Array.from({ length: 10 }, (_, i) => {
    const t = (i / 9) * 0.4;
    return [t, truth(t) + (rand() - 0.5) * 0.06];
  });
