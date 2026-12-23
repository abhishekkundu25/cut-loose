import type { Flight, GameEvent, Spot } from "../contract";
import { TUNING } from "../rules/tuning.ts";
import { type Output, unit } from "./mix";
import { random } from "./random";
import { crossing, ground, leave } from "./passage";
import { almost, celebrate, close, daily, priority, type RecordKind, Sweets } from "./cues";

type Cut = Extract<GameEvent, { kind: "cut" }>;
const pan = ({ x }: Spot) => 0.65 * Math.tanh(x / 2.4);
const height = (high: number) => unit((high - 2.45) / 2.8);
const overtone = (lift: number) => [1, 4 / 3, 1.5, 2][Math.round(lift * 3)];
const strength = (speed: number) => unit(Math.sqrt(speed / 33));

// The call always reaches up a ninth. Its answer changes under the same pedal.
const phrases = [
  [1, 1.5, 2.25, 2, 1.5, 0, 1.125, 0],
  [0.75, 1, 2.25, 0, 1.2, 1.125, 0.75, 0],
  [1, 0, 2.25, 1.5, 1.75, 0, 1.125, 1],
  [0.875, 1.5, 2.25, 0, 2, 1.5, 0, 1.125],
];

const tineRate = (n: number, step: number) => n / (step % 2 ? 2 : 1);
// The opening horn stands alone. Sync the five answering strikes to each half of the ring.
const reply = phrases[0].map(tineRate).slice(1).filter(Boolean);
const marks = TUNING.escape.laps;

export class Score {
  private readonly rand;
  private readonly sweets;
  private phrase = phrases[0];
  private step = 0;
  private next = 0;
  private pulse = 0;
  private heat = 0;
  private dare = 0;
  private phase: "ready" | "start" | "escaped" | "over" = "ready";
  private root = 1;
  private hunger = 0;
  private near = 0;
  private lit = 0;
  private called = -Infinity;
  private leftAt = -Infinity;
  private cutAt = -Infinity;
  private topAt = -Infinity;
  private high = 0;

  constructor(private readonly out: Output, seed: number) {
    this.rand = random(seed);
    this.sweets = new Sweets(out);
  }

  button(time: number, allowed: boolean) {
    this.out.play("bead", time, 0.21, allowed ? 1.18 : 0.59, 0, 2);
  }

  hear(events: readonly GameEvent[], t: number, flight: Flight | null) {
    const { out } = this;
    // Old-world events can still arrive all the way across, including a swallow.
    const away = events.find(e => e.kind === "escaped");
    if (away && this.phase !== "escaped") {
      this.phase = "escaped";
      this.leftAt = t;
      this.root = ground(away.holes + 1);
      leave(out, t, away, events.some(e => e.kind === "best" && e.what === "holes"),
        events.find(e => e.kind === "close")?.seconds);
    }
    if (this.phase === "escaped" && (away || !events.some(e => e.kind === "arrived" || (e.kind === "run" && e.phase !== "over")))) {
      crossing(out, t, t - this.leftAt, this.root);
      return;
    }
    let record: RecordKind | undefined;
    let lastCut: Cut | undefined;
    let lap: Extract<GameEvent, { kind: "lap" }> | undefined;
    let done = 0;
    for (const e of events) {
      if (this.phase === "escaped" && e.kind !== "arrived" && e.kind !== "run") continue;
      if (this.phase === "over" && e.kind !== "run" && e.kind !== "launched") continue;
      switch (e.kind) {
        case "run":
          if (e.phase === "over") {
            if (this.phase === "start") this.end(t, e.why === "far", lastCut);
            if (e.nearest) almost(out, t, this.root, e.nearest);
          } else {
            if (this.phase === "escaped") out.quiet(t);
            out.cancel("goal", t);
            this.phase = e.phase;
            this.enter(t, 1, 0);
            if (e.phase === "start" && e.day) daily(out, t, e.day, !!e.counts);
          }
          break;
        case "escape":
          if (e.comes !== undefined) done = Math.floor(e.comes * marks);
          if (e.near >= 1 && this.near < 1 && t - this.called > 0.65) {
            this.called = t;
            out.play("tine", t, 0.155, 2.25 * this.root, 0.64, 4, "throw");
          }
          this.near = e.near;
          break;
        case "arrived": {
          out.cancel("passage", t);
          this.phase = "start";
          this.enter(t, e.number, e.hunger);
          const answer = { hungrier: 0.75, around: 1.5, fewer: 1.125, faster: 2 }[e.change];
          out.play("pulse", t, 0.42, this.root * 2 / 3, 0, 4);
          out.play("tine", t + 0.095, 0.18, answer * this.root, 0.4, 3);
          break;
        }
        case "launched":
          this.phase = "start";
          if (this.root !== 1) break;
          out.play("recoil", t, 0.29, 0.75, 0, 3);
          out.play("halo", t, 0.092, 0.5, -0.58, 2);
          break;
        case "dare":
          this.dare = unit(e.level);
          break;
        case "heat":
          this.heat = unit(e.level);
          break;
        case "stroke":
          if (e.phase === "end") out.blade(t, 0, 0);
          break;
        case "blade":
          out.blade(t, strength(e.speed), pan(e.at));
          break;
        case "cut":
          // If the cut leaves too little to live, its snap belongs to the end.
          if (events.some(x => x.kind === "run" && x.phase === "over")) lastCut = e;
          else this.cut(t, e);
          break;
        case "close":
          if (!lastCut) close(out, t, this.root, e.seconds, pan(e.at));
          break;
        case "past":
          if (e.outer) {
            out.play("snap", t, 0.47, 0.64, pan(e.at), 4);
            out.play("recoil", t + 0.048, 0.4, 0.59, 0, 4);
          } else out.play("miss", t, 0.22, 1, pan(e.at), 2);
          break;
        case "fed":
          out.play("gulp", t, 0.31 + 0.27 * Math.sqrt(e.mass) + 0.11 * this.heat, 1.1 - 0.32 * e.mass, pan(e.at), 4);
          break;
        case "top":
          this.high = height(e.high);
          this.topAt = t;
          out.cancel("throw", t);
          out.play("halo", t, 0.095 - 0.061 * this.high, this.root * overtone(this.high), -0.91, 2);
          break;
        case "lap":
          lap = e;
          break;
        case "score":
          if (e.gain > 0) out.play("bead", t, 0.13, e.word ? 2.25 : 1.5, pan(e.at), 2);
          break;
        case "record":
        case "best":
          if (!record || priority[e.what] > priority[record]) record = e.what;
          break;
        case "guest":
          this.sweets.guest(t, this.root, e);
          break;
        case "ate":
          this.sweets.eat(t, this.root, e.id, pan(e.at));
          break;
        case "swallowed":
          this.end(t, false, lastCut);
          break;
      }
    }
    if (this.phase !== "start") return;
    // The world reports a lap in the same frame as the rules light its mark.
    if (done > this.lit) this.light(t, done);
    else if (lap && (!done || lap.laps > marks)) {
      out.play("tine", t, 0.21, this.root * [1.5, 0.75, 1, 1.125][lap.laps % 4], pan(lap.at), 3);
    }
    if (record) celebrate(out, t, this.root, record);
    if (flight) this.follow(t, flight);
  }

  private enter(t: number, number: number, hunger: number) {
    this.sweets.clear();
    this.root = ground(number);
    this.hunger = hunger;
    this.lit = this.near = this.step = this.heat = this.dare = this.high = 0;
    this.next = this.pulse = t;
    this.cutAt = this.topAt = this.called = -Infinity;
  }

  private light(t: number, done: number) {
    this.lit = done;
    const side = 0.64 * Math.sin(2 * Math.PI * (done - 0.5) / marks);
    const note = reply[(done - 1) % reply.length];
    this.out.play("tine", t, 0.17 + 0.12 * done / marks, this.root * note, side, 3);
    if (done < marks) return;
    // The wave spreads from the last mark. Leave the cut window and the escape their own cues.
    this.out.play("pulse", t, 0.39, this.root, 0, 4);
    this.out.play("rush", t, 0.195, 1.64, -0.88, 3);
    this.out.play("rush", t + 0.055, 0.17, 1.64, 0.88, 3);
  }

  private end(t: number, far: boolean, cut?: Cut) {
    this.phase = "over";
    this.out.quiet(t);
    if (cut) {
      this.out.play("snap", t, 0.64, 1.17, pan(cut.at), 6);
      t += 0.052;
    }
    if (far) this.out.play("halo", t, 0.14, 2, 0, 5);
    else this.out.play("end", t, 0.64, 1, 0, 5);
  }

  private cut(t: number, e: Cut) {
    const { out } = this;
    this.cutAt = t;
    this.topAt = -Infinity;
    this.high = height(e.high);
    const wide = 0.31 + 0.65 * this.high;
    const hand = pan(e.at);
    out.cancel("throw", t);
    out.play("snap", t, 0.67 + 0.13 * strength(e.speed), 0.83 + 0.46 * unit(e.stretch - 1), hand, 6);
    out.play("recoil", t + 0.009, 0.32 + 0.37 * Math.sqrt(e.tail), 1.11 - 0.42 * e.tail, hand / 2, 5);
    for (const side of [-1, 1]) {
      out.play("wing", t + 0.031 + side * 0.009, 0.24 - 0.084 * this.high, 1 + side * 0.014, side * wide, 4, "throw");
      out.play("halo", t + 0.15, 0.13 - 0.07 * this.high, (side < 0 ? 2 / 3 : 1) * this.root * overtone(this.high), side * wide, 2, "throw");
    }
  }

  private follow(t: number, f: Flight) {
    const { root, dare, out } = this;
    const heat = this.hunger + (1 - this.hunger) * this.heat;
    const long = unit((f.stretch - 1.13) / 1.04);
    const near = unit(1 - f.gap / 1.34);
    // The forecast jumps back to 150 ms on touching the rim. Keep tightening through that grace period.
    const risk = Math.max(unit(1 - f.left / 2.1), f.gap <= 0 ? 1 : 0);
    const draw = 0.45 * long + 0.21 * near + 0.34 * risk;
    const lift = Math.max(height(Math.hypot(f.at.x, f.at.y)), this.high * unit(1 - (t - this.cutAt) / 1.6));
    const hold = Math.max(0, 1 - Math.max(0, t - this.topAt - 0.33) / 0.62);
    const air = Math.max(lift, hold * (0.53 + 0.47 * this.high)) * (1 - risk);
    const release = unit((t - this.cutAt - 0.083) / 0.42);
    const weight = (1 - air * 0.91) * (0.22 + 0.78 * release);
    out.follow(t, {
      root, call: this.near >= 1 ? 0.154 : 0.065 * unit((this.near - 0.4) / 0.6),
      bass: (0.35 + 0.11 * draw + 0.08 * heat) * weight,
      throat: (0.073 + 0.21 * draw + 0.16 * heat) * weight,
      pitch: 2 ** (2.21 * draw + 0.34 * unit((f.stretch - 2.17) / 0.57)),
      beat: 0.74 + 3.6 * near ** 2 + 12 * risk ** 3,
      pull: (0.026 + 0.226 * draw) * release * (1 - air),
      // Small remnants can reach the rim at a lower pitch. The open fifth always arrives half a second out.
      fifth: 0.137 * unit((0.5 - f.left) / 0.085) * release,
      pan: pan(f.at) * 0.68,
      music: (1 - 0.84 * air) * (1 - 0.52 * dare) * (0.24 + 0.76 * release),
    });
    if (air > 0.48 || release < 0.2) return;
    if (t >= this.next) {
      if (!this.step) this.phrase = phrases[Math.floor(this.rand() * phrases.length)];
      const n = this.phrase[this.step];
      const side = this.step % 2 ? 0.65 : -0.56;
      if (n) {
        if (this.step % 2 === 0) out.play("horn", t, 0.222, root * n / (n > 2 ? 2 : 1), side, 1, "music");
        if (this.step || heat > 0.5) out.play("tine", t, 0.132, root * tineRate(n, this.step), -side, 1, "music");
      }
      this.next = t + (0.96 - 0.27 * heat - 0.16 * dare) * (this.step % 2 ? 0.8 : 1.2);
      this.step = (this.step + 1) % this.phrase.length;
    }
    if (t >= this.pulse && (dare > 0.1 || heat > 0.34)) {
      const level = 0.125 + 0.17 * dare + 0.048 * heat;
      out.play("pulse", t, level, root, 0, 2, "music");
      out.play("pulse", t + 0.121, level * 0.56, 1.33 * root, 0, 1, "music");
      this.pulse = t + 0.92 - 0.41 * dare - 0.17 * heat;
    }
  }
}
