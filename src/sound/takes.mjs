import { build } from "vite";
import { FRAME, Shown, swipe, wayFor } from "../../scripts/world-lab.mjs";

const at = { x: -1.2, y: 1.5 };
const start = { kind: "run", phase: "start", laps: 0, best: 0, score: 0 };
const over = { ...start, phase: "over" };
const cut = { kind: "cut", stroke: 1, at, from: at, to: at, stretch: 1.55, gap: 0.58, left: 0.7, speed: 18,
  high: 3.5, before: 2.1, tail: 0.3, mass: 0.7 };
const rescue = { ...cut, left: 0.085, gap: 0.12, stretch: 2.09, high: 5.25 };
const record = { kind: "record", what: "score", value: 12, before: 11 };
const score = { kind: "score", score: 4, gain: 1, at, word: null };
const shots = {
  cut, rescue, record, score,
  launched: { kind: "launched", at, mass: 1 },
  fed: { kind: "fed", at, mass: 0.37 },
  top: { kind: "top", at, high: 4.3 },
  lap: { kind: "lap", laps: 3, at },
  laps: { ...record, what: "laps" }, throw: { ...record, what: "throw" },
  ate: { kind: "ate", id: 1, mass: 0.05, at },
  blade: { kind: "blade", at, speed: 20 },
  miss: { kind: "past", stroke: 1, at, outer: false },
  wrong: { kind: "past", stroke: 1, at, outer: true },
  end: { kind: "swallowed", mass: 0.45, at },
  far: { ...over, why: "far" },
};

const shotsOnly = [...Object.keys(shots), "button", "denied"];
export const takes = ["early", "late", "lost", "again", "run", "music", "effects", "hole", "hot", "stress", ...shotsOnly];

let lab;
async function trace(name) {
  if (!lab) {
    await build({ configFile: false, logLevel: "error", build: {
      ssr: "src/world/lab.ts", target: "es2023", outDir: ".builds/sound/lab",
    } });
    lab = await import("../../.builds/sound/lab/lab.js");
  }
  const scene = new Shown(), world = new lab.JellyWorld(scene);
  const long = ["run", "music", "effects"].includes(name);
  // Seconds to the rim and fraction left behind. After six throws, let the tip fall in.
  const cuts = long ? [[0.8, 0.24], [0.14, 0.27], [0.5, 0.32], [0.17, 0.34], [0.11, 0.42], [0.13, 0.45]]
    : name === "late" ? [[0.1, 0.32]] : [];
  const frames = [];
  let launch = 0;
  const seconds = long ? 60 : name === "again" ? 10 : 12;
  for (let i = 0; i < seconds * 60; i++) {
    const events = [];
    if (i === launch) {
      world.do({ kind: "clear" });
      // A fixed orbit keeps mix comparisons independent of the current rules.
      world.do({ kind: "hole", hole: { rim: 0.8, pull: 52, drain: 0.36, thins: 3 }, over: 0 });
      world.do({ kind: "launch", distance: 2.65, mass: 1, flavour: "", clockwise: true });
      events.push(start);
    }
    const f = world.flight;
    if (f && name === "early" && f.stretch >= 1.3 && f.mass === 1) cuts.push([Infinity, 0.32]);
    if (f && cuts.length && f.left <= cuts[0][0]) {
      events.push(...swipe(world, wayFor(cuts.shift()[1], scene, f)));
    } else events.push(...world.step(FRAME));
    const flight = world.flight;
    if (flight) {
      events.push({ kind: "dare", level: Math.max(0, 1 - flight.left / 2) });
      if (long) {
        events.push({ kind: "heat", level: i / 3600 });
        const lap = events.find(e => e.kind === "lap");
        if (lap) events.push({ ...score, score: lap.laps, at: lap.at });
        if (lap?.laps === 12) events.push(record);
        if (lap?.laps === 6) events.push({ ...shots.ate, at: lap.at });
      }
    } else if (events.some(e => e.kind === "swallowed")) {
      events.push(over);
      if (name === "again") launch = i + 16;
    }
    frames.push({ events, flight });
  }
  if (long) {
    const end = frames.findIndex(f => f.events.includes(over)) / 60;
    if (end < 57) throw Error("The scripted run needs retuning, swallowed at " + end);
  }
  return frames;
}

export async function script(name) {
  if (!takes.includes(name)) throw Error("No take " + name);
  if (shotsOnly.includes(name)) {
    return Array.from({ length: 180 }, (_, i) => ({
      events: i === 0 ? [start] : i === 12 && shots[name] ? [{ ...shots[name], time: 0.2 }] : [], flight: null,
    }));
  }
  if (name === "hole" || name === "hot" || name === "stress") {
    const stress = name === "stress";
    return Array.from({ length: stress ? 600 : 300 }, (_, i) => {
      const events = i ? [] : [start, { kind: "heat", level: name === "hole" ? 0 : 1 }];
      if (stress && i % 6 === 0) events.push(rescue, shots.fed, score, shots.blade);
      return { events, flight: { at, speed: at, tip: at, laps: 0, mass: 1, stretch: 1, gap: 1.35, left: Infinity } };
    });
  }
  return trace(name);
}
