// The rotor rig, modelled in code and drawn with WebGL2. No 3D library and no model file.
// Units are roughly metres. The shaft lies along x, y is up.

const TAU = Math.PI * 2;
export const FLOOR = -1.18;
type V3 = [number, number, number];

/* Materials. Probe tips are PROBE + 0..3, so each can light up with its sensor. */
const STEEL = 0;
const BLADE = 1;
const PAINT = 2;
const BASE = 3;
const PROBE = 10;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

class Mesh {
  data: number[] = []; // position, normal, (material, shade, turns)
  tri(p: V3[], n: V3[], material: number, shade: number[], turns: number) {
    for (let i = 0; i < 3; i++) this.data.push(...p[i], ...n[i], material, shade[i], turns);
  }
  quad(p: V3[], n: V3[], material: number, shade: number[], turns: number) {
    this.tri([p[0], p[1], p[2]], [n[0], n[1], n[2]], material, [shade[0], shade[1], shade[2]], turns);
    this.tri([p[0], p[2], p[3]], [n[0], n[2], n[3]], material, [shade[0], shade[2], shade[3]], turns);
  }

  /** Spins an outline of [x, radius] points around the shaft. Small steps in the outline become bevels. */
  lathe(outline: [number, number][], material: number, turns: number, place: (p: V3) => V3 = (p) => p, round = 64) {
    for (let k = 0; k < outline.length - 1; k++) {
      const [[x0, r0], [x1, r1]] = [outline[k], outline[k + 1]];
      const l = Math.hypot(x1 - x0, r1 - r0) || 1;
      const [nx, nr] = [-(r1 - r0) / l, (x1 - x0) / l];
      for (let i = 0; i < round; i++) {
        const [a, b] = [(i / round) * TAU, ((i + 1) / round) * TAU];
        const at = (x: number, r: number, t: number) => place([x, Math.cos(t) * r, Math.sin(t) * r]);
        const zero = place([0, 0, 0]);
        const norm = (t: number) => sub(place([nx, Math.cos(t) * nr, Math.sin(t) * nr]), zero);
        this.quad([at(x0, r0, a), at(x1, r1, a), at(x1, r1, b), at(x0, r0, b)], [norm(a), norm(a), norm(b), norm(b)], material, [1, 1, 1, 1], turns);
      }
    }
  }

  /** A block that can narrow towards the top. */
  block(x: [number, number], y: [number, number], z: number, top: number, material: number) {
    const c = (sx: number, sy: number, sz: number): V3 => {
      const w = sy ? top : 1;
      const mid = (x[0] + x[1]) / 2;
      return [mid + (sx ? 1 : -1) * ((x[1] - x[0]) / 2) * w, y[sy], (sz ? 1 : -1) * z * w];
    };
    const faces = [
      [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)],
      [c(1, 0, 0), c(0, 0, 0), c(0, 1, 0), c(1, 1, 0)],
      [c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1)],
      [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)],
      [c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0)],
    ];
    for (const f of faces) {
      const n = unit(cross(sub(f[1], f[0]), sub(f[3], f[0])));
      this.quad(f, [n, n, n, n], material, [0.55, 0.55, 1, 1], 0);
    }
  }

  /** A ring of blades with a real section: thick nose, thin tail, twisting from root to tip. */
  blades(x: number, root: number, tip: number, count: number) {
    const SPAN = 7;
    const LOOP = 14;
    const rows: V3[][] = [];
    for (let s = 0; s <= SPAN; s++) {
      const f = s / SPAN;
      const r = root + (tip - root) * f;
      const chord = 0.2 - 0.05 * f;
      const turn = 0.45 + 0.65 * f;
      const row: V3[] = [];
      for (let i = 0; i < LOOP; i++) {
        const t = (i / LOOP) * TAU;
        const along = Math.cos(t) * 0.5; // -0.5 is the tail, 0.5 the nose
        const thick = Math.sin(t) * (0.055 - 0.025 * f) * (0.45 + 0.55 * (along + 0.5)) * 1.2;
        const camber = 0.18 * (0.25 - along * along) * chord * 2.2;
        const [u, v] = [along * chord, thick + camber];
        const px = u * Math.cos(turn) - v * Math.sin(turn);
        const pz = u * Math.sin(turn) + v * Math.cos(turn);
        // sweep the blade around its disc a little, so the tips lean into the turn
        const lean = pz / r + 0.12 * f * f;
        row.push([x + px, Math.cos(lean) * r, Math.sin(lean) * r]);
      }
      rows.push(row);
    }
    const normal = (s: number, i: number) => {
      const up = sub(rows[Math.min(SPAN, s + 1)][i], rows[Math.max(0, s - 1)][i]);
      const round = sub(rows[s][(i + 1) % LOOP], rows[s][(i + LOOP - 1) % LOOP]);
      return unit(cross(round, up));
    };
    for (let b = 0; b < count; b++) {
      const [c, d] = [Math.cos((b / count) * TAU), Math.sin((b / count) * TAU)];
      const go = ([px, py, pz]: V3): V3 => [px, py * c - pz * d, py * d + pz * c];
      for (let s = 0; s < SPAN; s++) {
        const [low, high] = [0.25 + 0.75 * (s / SPAN) ** 0.6, 0.25 + 0.75 * ((s + 1) / SPAN) ** 0.6];
        for (let i = 0; i < LOOP; i++) {
          const j = (i + 1) % LOOP;
          this.quad(
            [go(rows[s][i]), go(rows[s][j]), go(rows[s + 1][j]), go(rows[s + 1][i])],
            [go(normal(s, i)), go(normal(s, j)), go(normal(s + 1, j)), go(normal(s + 1, i))],
            BLADE,
            [low, low, high, high],
            1,
          );
        }
      }
      const out = go(unit([0, 1, 0.1]));
      for (let i = 1; i < LOOP - 1; i++) this.tri([go(rows[SPAN][0]), go(rows[SPAN][i]), go(rows[SPAN][i + 1])], [out, out, out], BLADE, [1, 1, 1], 1);
    }
  }
}

function build() {
  const turning = new Mesh();
  // the shaft, stepped where parts seat on it
  turning.lathe([[-2.3, 0], [-2.3, 0.08], [-1.86, 0.08], [-1.85, 0.1], [-1.3, 0.1], [-1.28, 0.13], [-1.12, 0.13], [-1.1, 0.15], [1.16, 0.15], [1.18, 0.13], [1.3, 0.13], [1.32, 0.1], [1.92, 0.1], [1.95, 0.07], [1.95, 0]], STEEL, 1);
  // coupling to the motor
  turning.lathe([[-2.14, 0.08], [-2.14, 0.19], [-2.12, 0.21], [-2.05, 0.21], [-2.04, 0.17], [-2.0, 0.17], [-1.99, 0.21], [-1.92, 0.21], [-1.9, 0.19], [-1.9, 0.08]], STEEL, 1);
  for (const [x, r, count] of [[-0.78, 0.66, 26], [0.04, 0.88, 32], [0.82, 0.66, 26]]) {
    const hub = r * 0.44;
    turning.lathe([[x - 0.16, 0.15], [x - 0.16, 0.21], [x - 0.14, 0.23], [x - 0.07, 0.23], [x - 0.055, hub - 0.07], [x - 0.11, hub - 0.05], [x - 0.11, hub - 0.01], [x - 0.1, hub], [x + 0.1, hub], [x + 0.11, hub - 0.01], [x + 0.11, hub - 0.05], [x + 0.055, hub - 0.07], [x + 0.07, 0.23], [x + 0.14, 0.23], [x + 0.16, 0.21], [x + 0.16, 0.15]], STEEL, 1, undefined, 80);
    turning.blades(x, hub - 0.01, r, count);
  }

  const fixed = new Mesh();
  fixed.block([-3.3, 2.15], [FLOOR, FLOOR + 0.13], 0.72, 0.985, BASE);
  for (const x of [-1.6, 1.6]) {
    fixed.lathe([[x - 0.15, 0.125], [x - 0.15, 0.29], [x - 0.13, 0.31], [x + 0.13, 0.31], [x + 0.15, 0.29], [x + 0.15, 0.125], [x - 0.15, 0.125]], PAINT, 0);
    fixed.lathe([[x - 0.158, 0.115], [x - 0.158, 0.175], [x + 0.158, 0.175], [x + 0.158, 0.115]], STEEL, 0);
    fixed.block([x - 0.19, x + 0.19], [FLOOR + 0.13, -0.2], 0.46, 0.6, PAINT);
    fixed.block([x - 0.26, x + 0.26], [FLOOR + 0.13, FLOOR + 0.2], 0.58, 0.96, PAINT);
  }
  // the motor, with cooling fins
  const fins: [number, number][] = [[-3.16, 0], [-3.16, 0.3], [-3.12, 0.36]];
  for (let i = 0; i < 9; i++) fins.push([-3.08 + i * 0.075, 0.36], [-3.08 + i * 0.075, 0.42], [-3.045 + i * 0.075, 0.42], [-3.045 + i * 0.075, 0.36]);
  fins.push([-2.38, 0.36], [-2.34, 0.3], [-2.34, 0.14], [-2.29, 0.12], [-2.29, 0.08]);
  fixed.lathe(fins, PAINT, 0);
  fixed.block([-3.05, -2.45], [FLOOR + 0.13, -0.3], 0.4, 0.72, PAINT);
  // four probes: two on each bearing, a quarter turn apart
  [[-1.6, 0], [-1.6, 1], [1.6, 0], [1.6, 1]].forEach(([x, side], i) => {
    const stand = ([a, b, c]: V3): V3 => (side ? [x + b, c, 0.3 + a] : [x + b, 0.3 + a, c]);
    fixed.lathe([[0, 0.05], [0.05, 0.05], [0.06, 0.032], [0.24, 0.032], [0.24, 0]], STEEL, 0, stand, 24);
    fixed.lathe([[0.24, 0.045], [0.25, 0.055], [0.32, 0.055], [0.335, 0.04], [0.335, 0]], PROBE + i, 0, stand, 24);
  });
  return { turning: new Float32Array(turning.data), fixed: new Float32Array(fixed.data) };
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 m;
uniform mat4 view;
uniform float spin, mirror, floorY;
uniform vec2 whirl;
out vec3 at, normal, round;
out float shade, reach;
flat out float material;
void main() {
  vec3 q = p, k = n;
  if (m.z > 0.5) {
    float c = cos(spin), s = sin(spin);
    mat2 r = mat2(c, s, -s, c);
    q.yz = r * q.yz;
    k.yz = r * k.yz;
    // the shaft bows between its bearings
    q.yz += whirl * max(0.0, cos(clamp(p.x / 1.75, -1.0, 1.0) * 1.5708));
  }
  round = vec3(0.0, -p.z, p.y);
  if (m.z > 0.5) { float c = cos(spin), s = sin(spin); round.yz = mat2(c, s, -s, c) * round.yz; }
  if (mirror > 0.5) { q.y = 2.0 * floorY - q.y; k.y = -k.y; round.y = -round.y; }
  at = q; normal = k; shade = m.y; material = m.x; reach = length(p.yz);
  gl_Position = view * vec4(q, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 at, normal, round;
in float shade, reach;
flat in float material;
uniform vec3 eye, sky, amber, light, dark;
uniform vec4 probes;
uniform float strain, ghost, fade;
out vec4 color;

// one softbox: a bright rectangle somewhere around the machine
float box(vec3 d, vec3 c, vec3 u, vec2 size, float soft) {
  c = normalize(c); u = normalize(u - c * dot(u, c));
  float t = dot(d, c);
  if (t <= 0.02) return 0.0;
  vec2 e = size - abs(vec2(dot(d, u), dot(d, cross(c, u))) / t);
  return smoothstep(-soft, soft, e.x) * smoothstep(-soft, soft, e.y);
}
vec3 studio(vec3 d, float rough) {
  float s = 0.05 + rough * 0.9, dim = 1.0 / (1.0 + rough * 1.6);
  vec3 c = mix(dark * 0.5, sky * 0.1, smoothstep(-0.5, 0.9, d.y));
  c += light * 3.4 * dim * box(d, vec3(0.1, 1.0, 0.35), vec3(1, 0, 0), vec2(1.7, 0.3), s);
  c += sky * 2.6 * dim * box(d, vec3(-0.9, 0.3, 0.6), vec3(0, 0, 1), vec2(0.28, 1.0), s);
  c += mix(light * 0.5, amber * 1.6, 0.2 + 0.8 * strain) * dim * box(d, vec3(0.9, 0.25, -0.55), vec3(0, 0, 1), vec2(0.24, 1.0), s);
  c += sky * 0.5 * dim * box(d, vec3(0.25, -0.05, 1.0), vec3(1, 0, 0), vec2(1.2, 0.18), s);
  return c;
}
void main() {
  vec3 v = normalize(eye - at), n = normalize(normal);
  if (dot(n, v) < 0.0) n = -n;
  float edge = 1.0 - max(0.0, dot(n, v));
  if (ghost > 0.0) {
    float a = (0.05 + 0.75 * pow(edge, 2.2)) * ghost;
    color = vec4(light * a, a);
    return;
  }
  vec3 c;
  if (material > 9.5) {
    float on = probes[int(material - 9.5)];
    c = amber * (0.04 + on * (0.3 + 0.3 * (1.0 - edge))) + studio(reflect(-v, n), 0.3) * 0.08;
  } else {
    bool blade = abs(material - 1.0) < 0.5, steel = material < 0.5, base = material > 2.5;
    float rough = blade ? 0.16 : steel ? 0.24 : base ? 0.5 : 0.42;
    vec3 tint = blade ? mix(light, sky, 0.25) * 0.85 : steel ? light * 0.72 : vec3(0.05);
    vec3 shine = tint + (1.0 - tint) * pow(edge, 5.0) * (1.0 - rough);
    c = studio(reflect(-v, n), rough) * shine;
    if (steel) {
      // turned metal: light smears across the tool marks
      vec3 t = normalize(round + 1e-5), h = normalize(v + normalize(vec3(0.1, 1.0, 0.5)));
      float grain = 0.9 + 0.1 * sin(reach * 420.0);
      c += light * 0.4 * pow(sqrt(max(0.0, 1.0 - pow(dot(t, h), 2.0))), 70.0) * grain;
    }
    if (!blade && !steel) {
      float top = 0.5 + 0.5 * dot(n, normalize(vec3(-0.2, 1.0, 0.5)));
      c += mix(dark, sky, base ? 0.03 : 0.07) * (0.1 + 0.6 * top * top);
    }
    c *= shade;
    // strain glows from the middle of the shaft outwards
    if (material < 1.5) c = mix(c, c * amber * 1.5 + amber * 0.04, strain * exp(-at.x * at.x * 0.55) * (blade ? 0.95 : 0.6));
  }
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  color = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0) * fade;
}`;

const FLOOR_VERTEX = `#version 300 es
layout(location=0) in vec2 p;
uniform mat4 view; uniform float floorY;
out vec2 at;
void main() { at = p * vec2(9.0, 6.0); gl_Position = view * vec4(at.x, floorY, at.y, 1.0); }`;

const FLOOR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; uniform vec3 ground, sky; out vec4 color;
void main() {
  // a pool of light around the machine, a soft shadow under it, and nothing at the edges
  vec2 q = vec2(at.x + 0.55, at.y);
  float pool = exp(-dot(q * vec2(0.3, 0.55), q * vec2(0.3, 0.55)));
  vec2 d = max(abs(q) - vec2(2.7, 0.7), 0.0);
  float shadow = exp(-dot(d, d) * 5.0);
  vec3 c = ground + pow(sky, vec3(0.4545)) * pool * 0.13 * (1.0 - 0.9 * shadow);
  float solid = mix(1.0, 0.8, pool);
  color = vec4(c * solid, solid);
}`;

/* Just enough matrix maths for one camera. Column-major, as WebGL wants. */
function camera(yaw: number, pitch: number, far: number, aspect: number, focus: V3) {
  const eye: V3 = [focus[0] + Math.sin(yaw) * Math.cos(pitch) * far, focus[1] + Math.sin(pitch) * far, focus[2] + Math.cos(yaw) * Math.cos(pitch) * far];
  const z = unit(sub(eye, focus));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  const dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  const f = 1 / Math.tan(0.25);
  const [near, end] = [0.5, 60];
  const look = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1];
  const lens = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (end + near) / (near - end), -1, 0, 0, (2 * end * near) / (near - end), 0];
  const view = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) view[c * 4 + r] += lens[k * 4 + r] * look[c * 4 + k];
  return { eye, view };
}

export interface Pose {
  spin: number;
  whirl: [number, number];
  /** 0 to 1: how hard the shaft is working, shown as an amber glow. */
  strain: number;
  /** 0 to 1: how visible the healthy twin is. */
  twin: number;
  probes: [number, number, number, number];
  yaw: number;
  pitch: number;
}

/** Returns a function that draws one frame, or null where WebGL2 is not available. */
export function createMachine(canvas: HTMLCanvasElement, token: (name: string) => string) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const program = (vertex: string, fragment: string) => {
    const p = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'The rotor shader did not link');
    const found = new Map<string, WebGLUniformLocation | null>();
    return { p, at: (name: string) => found.get(name) ?? (found.set(name, gl.getUniformLocation(p, name)), found.get(name)!) };
  };
  const metal = program(VERTEX, FRAGMENT);
  const ground = program(FLOOR_VERTEX, FLOOR_FRAGMENT);

  const upload = (data: Float32Array, sizes: number[]) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((a, b) => a + b);
    let from = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, from * 4);
      from += size;
    });
    return { vao, count: data.length / stride };
  };
  const parts = build();
  const turning = upload(parts.turning, [3, 3, 3]);
  const fixed = upload(parts.fixed, [3, 3, 3]);
  const plane = upload(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), [2]);

  const srgb = (name: string): V3 => {
    const n = parseInt(token(name).slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  const linear = (name: string) => srgb(name).map((c) => c ** 2.2) as V3;
  const [sky, amber, light, dark, back] = [linear('--sky'), linear('--amber'), linear('--text'), linear('--line'), srgb('--deep')];

  return (pose: Pose) => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
    if (!w || !h || gl.isContextLost()) return;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const aspect = w / h;
    // step back for narrow screens, and when one end of the machine swings towards the viewer
    const near = 1 + Math.max(0, Math.abs(Math.sin(pose.yaw)) - 0.6) * 0.8;
    const { eye, view } = camera(pose.yaw, pose.pitch, 7 * near * Math.max(1, 1.75 / aspect), aspect, [-0.55, -0.42, 0]);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.useProgram(metal.p);
    gl.uniformMatrix4fv(metal.at('view'), false, view);
    gl.uniform3fv(metal.at('eye'), eye);
    gl.uniform3fv(metal.at('sky'), sky);
    gl.uniform3fv(metal.at('amber'), amber);
    gl.uniform3fv(metal.at('light'), light);
    gl.uniform3fv(metal.at('dark'), dark);
    gl.uniform4fv(metal.at('probes'), pose.probes);
    gl.uniform1f(metal.at('floorY'), FLOOR);
    gl.uniform1f(metal.at('spin'), pose.spin);
    gl.uniform2fv(metal.at('whirl'), pose.whirl);
    gl.uniform1f(metal.at('strain'), pose.strain);
    gl.uniform1f(metal.at('ghost'), 0);
    const draw = (mesh: { vao: WebGLVertexArrayObject | null; count: number }) => {
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    };

    // 1. the reflection in the floor
    gl.uniform1f(metal.at('mirror'), 1);
    gl.uniform1f(metal.at('fade'), 1);
    draw(turning);
    draw(fixed);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // 2. the floor over it
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(ground.p);
    gl.uniformMatrix4fv(ground.at('view'), false, view);
    gl.uniform1f(ground.at('floorY'), FLOOR);
    gl.uniform3fv(ground.at('ground'), back);
    gl.uniform3fv(ground.at('sky'), sky);
    draw(plane);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 3. the machine
    gl.useProgram(metal.p);
    gl.uniform1f(metal.at('mirror'), 0);
    draw(turning);
    draw(fixed);

    // 4. its healthy twin, seen as a glass outline where the two no longer agree
    if (pose.twin > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.uniform2f(metal.at('whirl'), 0, 0);
      gl.uniform1f(metal.at('ghost'), pose.twin);
      draw(turning);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  };
}
