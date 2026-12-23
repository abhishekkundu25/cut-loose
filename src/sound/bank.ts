import { addBell, addBubble, addNoise, addThud, between, createTape, finish, type Tape } from "../audio/dsp";
import { random } from "./random";

export const rate = 32000;
const turn = 2 * Math.PI;
const sin = Math.sin;

function wind(t: Tape, at: number, from: number, to: number, attack: number, fall: number, gain: number, resonance = 2) {
  addNoise(t, at, attack + 6 * fall, {
    freq: s => to + (from - to) * Math.exp(-s / fall),
    gain: s => gain * Math.min(1, s / attack) * Math.exp(-s / fall),
    resonance,
  });
}

function ring(t: Tape, freq: number, gain: number, attack: number, decay: number, at = 0) {
  addBell(t, at, { freq, gain, attack, decay });
}

// Four seconds, all partials meeting again at the splice. Keep the low G steady
// while the throat above it turns. These harmonics carry the bass on phones.
function hole(t: Tape) {
  for (let i = 0; i < t.samples.length; i++) {
    const a = turn * i / t.samples.length;
    const p = 192 * a + 0.27 * sin(a);
    t.samples[i] = sin(p) + 0.32 * sin(2 * p + 0.56) + 0.29 * sin(3 * p + sin(3 * a))
      + 0.19 * sin(4 * p + 0.38) + 0.11 * sin(6 * p + 0.62 * sin(5 * a)) + 0.1 * sin(193 * a);
  }
}

function throat(t: Tape) {
  for (let i = 0; i < t.samples.length; i++) {
    const a = turn * i / t.samples.length;
    const p = 144 * a + 0.42 * sin(2 * a);
    t.samples[i] = 0.6 * sin(3 * p) + 0.51 * sin(4 * p + 0.4) + 0.29 * sin(7 * p + sin(a))
      + 0.18 * sin(8 * p + sin(3 * a)) + 0.15 * sin(11 * p) + 0.22 * sin(4 * p + 5 * a);
  }
  addNoise(t, 0, 3, { freq: s => 135 + 49 * sin(turn * s / 3), gain: () => 0.22, resonance: 3 });
}

// A pair of bowed strands. Their difference in Hz is controlled in flight.
function wire(t: Tape) {
  for (let i = 0; i < t.samples.length; i++) {
    const a = turn * i / t.samples.length;
    const p = 288 * a + 0.08 * sin(11 * a) + 0.07 * sin(7 * a);
    t.samples[i] = sin(p) + 0.35 * sin(2 * p + 0.4) + 0.21 * sin(3 * p + 0.15 * sin(5 * a))
      + 0.14 * sin(4 * p + 0.24) + 0.051 * sin(7 * p + sin(3 * a)) + 0.029 * sin(9 * p);
  }
  addNoise(t, 0, 2, { freq: s => 890 + 242 * sin(turn * s), gain: () => 0.046, resonance: 4 });
}

function snap(t: Tape) {
  wind(t, 0, 5900, 1550, 0.00022, 0.008, 0.44, 0.97);
  // The bridge jumps out, the string goes slack and the last fibres peel away.
  const hz = between(t.random, 164, 182);
  for (let i = 0; i < t.samples.length; i++) {
    const s = i / rate, p = turn * (hz * s + 6.8 * (1 - Math.exp(-s / 0.011)) + 0.24 * sin(86 * s));
    const env = Math.min(1, s * 2600) * Math.exp(-s / 0.059);
    t.samples[i] += env * (sin(p) + 0.46 * sin(2.02 * p) + 0.4 * sin(3.08 * p) + 0.29 * sin(5.12 * p));
  }
  for (let i = 0; i < 8; i++) {
    addBubble(t, 0.004 + 0.047 * (i + t.random()) / 8, {
      freq: between(t.random, 440, 1900), gain: 0.35, ring: 2.2, rise: -0.065,
    });
  }
}

function gulp(t: Tape) {
  wind(t, 0, 1820, 83, 0.041, 0.05, 0.33, 3);
  addThud(t, 0.029, { freq: 47, gain: 1, attack: 0.013, decay: 0.16, drop: 3.7, dropTime: 0.035, swayRate: 6, sway: 0.04 });
  ring(t, 143, 0.39, 0.042, 0.12, 0.07);
  ring(t, 192, 0.24, 0.039, 0.098, 0.062);
  addBubble(t, 0.07, { freq: between(t.random, 280, 360), gain: 0.56, rise: -0.115, ring: 3 });
}

function end(t: Tape) {
  for (let i = 0; i < t.samples.length; i++) {
    const s = i / rate, u = Math.max(0, s - 0.062);
    const p = turn * (s < 0.062 ? 690 * s + 3400 * s * s : 55.85 + 1112 * 0.029 * (1 - Math.exp(-u / 0.029)));
    t.samples[i] = Math.min(1, s / 0.023) * Math.exp(-u / 0.048) * (sin(p) + 0.24 * sin(2.03 * p));
  }
  wind(t, 0.036, 3800, 74, 0.035, 0.038, 0.4, 1.5);
  addThud(t, 0.126, { freq: 39, gain: 1.43, attack: 0.004, decay: 0.064, drop: 2.8, swayRate: 0, sway: 0 });
  ring(t, 157, 0.47, 0.018, 0.047, 0.133);
}

// Distant horn. A slow lip bend, breath in the upper partials and a frayed unison.
function horn(t: Tape) {
  const bend = between(t.random, 0.7, 1.4);
  for (let i = 0; i < t.samples.length; i++) {
    const s = i / rate, p = turn * (192 * s + bend * Math.exp(-s / 0.27)) + 0.13 * sin(17 * s);
    const env = (1 - Math.exp(-s / 0.24)) * Math.exp(-s / 1.14);
    t.samples[i] = env * (sin(p) + 0.31 * sin(p + 3.4 * s) + 0.39 * sin(2 * p + 0.34)
      + (0.26 + 0.11 * sin(5 * s)) * sin(3 * p) + 0.1 * sin(5 * p) + 0.05 * sin(8 * p + sin(8 * s)));
  }
  wind(t, 0, 520, 1500, 0.46, 0.73, 0.04, 5);
}

// A hollow tine. Short notes share its attack, long notes open into a high, split octave.
function tine(t: Tape) {
  ring(t, 384, 1, 0.004, 0.38);
  ring(t, 770, 0.28, 0.003, 0.12);
  ring(t, 1149, 0.22, 0.005, 0.24);
  ring(t, 1776, 0.26, 0.0017, 0.023);
  ring(t, 768, 0.32, 0.16, 0.47);
  ring(t, 765, 0.19, 0.32, 0.49);
  wind(t, 0, 2430, 540, 0.002, 0.025, 0.13);
}

function halo(t: Tape) {
  for (const [n, gain] of [[1, 0.65], [2, 0.22], [3, 0.17], [5, 0.06]]) {
    ring(t, 576 * n, gain, 0.23, 0.8 / Math.sqrt(n));
    ring(t, 576 * n + between(t.random, 1, 2.6), gain * 0.5, 0.34, 0.73 / Math.sqrt(n));
  }
  wind(t, 0, 420, 3400, 0.32, 0.34, 0.1, 2.7);
}

// An unstruck ninth hanging above the drone. Its octave and fifth shine through the bow.
function call(t: Tape) {
  for (let i = 0; i < t.samples.length; i++) {
    const a = turn * i / t.samples.length, p = 1728 * a + 0.05 * sin(9 * a);
    t.samples[i] = 0.75 * sin(p) + 0.27 * sin(p + 3 * a) + 0.34 * sin(2304 * a + 0.1 * sin(7 * a))
      + 0.19 * sin(2 * p) + 0.08 * sin(3 * p + 4 * a);
  }
}

// The ninth finally climbs to a major third. The lower voices open first.
function sunrise(t: Tape) {
  let high = 0;
  for (let i = 0; i < t.samples.length; i++) {
    const s = i / rate, bend = 1 - Math.exp(-18 * s);
    high += turn * (864 + 96 * bend * bend) / rate;
    const root = turn * 48 * s, air = 0.28 * sin(14 * s);
    const low = sin(root) + 0.55 * sin(2 * root) + 0.47 * sin(3 * root) + 0.41 * sin(4 * root);
    const open = sin(5 * root + air) + 0.56 * sin(6 * root) + 0.48 * sin(10 * root + air)
      + 0.51 * sin(high) + 0.24 * sin(2 * high) + 0.16 * sin(3 * high + air);
    t.samples[i] = (1 - Math.exp(-s / 0.015)) * Math.exp(-s / 0.36) * low
      + 0.59 * bend * Math.exp(-s / 0.49) * open;
  }
  wind(t, 0, 710, 110, 0.025, 0.088, 0.14);
}

// A stream of passing stars. Each streak drops in pitch as it crosses the ear.
function rush(t: Tape) {
  wind(t, 0, 180, 3100, 0.36, 0.31, 0.26, 1.4);
  for (let i = 0; i < 21; i++) {
    const at = between(t.random, 0.04, 0.91), hz = between(t.random, 720, 3800);
    wind(t, at, hz, hz * 0.39, 0.025, 0.036, 0.12, 16);
  }
}

export function makeBank(seed: number) {
  const r = random(seed);
  const patch = (seconds: number, count: number, render: (t: Tape) => void, loop = false) =>
    Array.from({ length: count }, () => {
      const tape = createTape(rate, seconds, r, loop);
      render(tape);
      return finish(tape, 1);
    });

  return {
    hole: patch(4, 1, hole, true), throat: patch(3, 1, throat, true), wire: patch(2, 1, wire, true),
    snap: patch(0.28, 6, snap), gulp: patch(0.76, 3, gulp), end: patch(0.37, 1, end),
    horn: patch(4.7, 2, horn), tine: patch(2.3, 1, tine), halo: patch(3.5, 2, halo),
    pulse: patch(0.48, 2, t => {
      addThud(t, 0, { freq: 72, gain: 1, attack: 0.009, decay: 0.066, drop: 0.86, swayRate: 8, sway: 0.029 });
      ring(t, 216, 0.51, 0.012, 0.065);
      wind(t, 0, 470, 120, 0.014, 0.04, 0.15);
    }),
    recoil: patch(0.81, 3, t => {
      addThud(t, 0, { freq: 96, gain: 1, attack: 0.002, decay: 0.146, drop: 1.7, swayRate: 9, sway: 0.16 });
      ring(t, 289, 0.41, 0.014, 0.13);
      addBubble(t, 0.032, { freq: between(r, 280, 360), gain: 0.54, rise: 0.27, ring: 3.8 });
    }),
    wing: patch(1.52, 3, t => {
      wind(t, 0, 130, 2080, 0.065, 0.174, 0.45, 1.4);
      wind(t, 0.037, 315, 4700, 0.13, 0.25, 0.12, 4);
      ring(t, 288, 0.66, 0.085, 0.24);
      ring(t, 576, 0.52, 0.137, 0.28);
    }),
    air: patch(1, 1, t => addNoise(t, 0, 1, {
      freq: s => 1730 + 280 * sin(turn * s), gain: () => 1, resonance: 1.5,
    }), true),
    bead: patch(0.25, 3, t => {
      addBubble(t, 0, { freq: between(r, 325, 410), gain: 1, rise: 0.32, ring: 2.8 });
      ring(t, 768, 0.51, 0.002, 0.042);
      ring(t, 1550, 0.19, 0.002, 0.032);
    }),
    miss: patch(0.31, 3, t => wind(t, 0, 2400, 230, 0.024, 0.053, 1)),
    call: patch(2, 1, call, true), sunrise: patch(1.19, 1, sunrise), rush: patch(1.25, 2, rush),
  };
}

export type Bank = ReturnType<typeof makeBank>;
export type Patch = keyof Bank;
