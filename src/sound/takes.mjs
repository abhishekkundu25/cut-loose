import { build } from "vite";
import { createPlayer, HANDS } from "../rules/players.ts";
import { random } from "../rules/random.ts";
import { createRules } from "../rules/rules.ts";
import { PICTURES } from "../rules/runs.ts";
import { FRAME, Shown, swipe, wayFor } from "../../scripts/world-lab.mjs";

const at = { x: -1.2, y: 1.5 };
const start = { kind: "run", phase: "start", laps: 0, best: 0, score: 0 };
const over = { ...start, phase: "over" };
const cut = { kind: "cut", stroke: 1, at, from: at, to: at, stretch: 1.55, gap: 0.58, left: 0.7, speed: 18,
  high: 3.5, before: 2.1, tail: 0.3, mass: 0.7 };
const rescue = { ...cut, left: 0.085, gap: 0.12, stretch: 2.09, high: 5.25 };
const record = { kind: "record", what: "score", value: 12, before: 11 };
const score = { kind: "score", score: 4, gain: 1, at, word: null };
const close = { kind: "close", seconds: 0.083, at };
const best = { kind: "best", what: "holes", value: 1, before: 0, flavour: "mint" };
const guest = { kind: "guest", what: "pearl", id: 21, isNew: true };
const arrived = { kind: "arrived", number: 2, change: "hungrier", hunger: 0.2, laps: 1 };
const shots = {
  cut, rescue, record, score, close, arrived,
  finer: { ...close, seconds: 0.01 },
  jelly: { ...best, what: "jelly", value: 4, before: 3 },
  latest: { ...best, what: "late", value: 0.03, before: 0.06 },
  holes: best, pearl: guest, comet: { ...guest, what: "comet" },
  daily: { ...start, day: "2026-12-24", counts: true },
  nearest: { ...over, nearest: { what: "laps", got: 8, goal: 9 } },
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
  small: { ...over, why: "small" },
};

const shotsOnly = [...Object.keys(shots), "button", "denied"];
export const takes = ["ring", "ten", "escape", "missed", "journey", "sweets", "early", "late", "lost", "again", "run", "music", "effects", "hole", "hot", "stress", ...shotsOnly];

let lab;
async function makeWorld(scene) {
  if (!lab) {
    await build({ configFile: false, logLevel: "error", build: {
      ssr: "src/world/lab.ts", target: "es2023", outDir: ".builds/sound/lab",
    } });
    lab = await import("../../.builds/sound/lab/lab.js");
  }
  return new lab.JellyWorld(scene);
}

// Keep the flight data without evaluating the lazy free getter in every frame.
function snapshot(flight) {
  if (!flight) return null;
  const { at, speed, tip, mass, laps, stretch, gap, left } = flight;
  return { at, speed, tip, mass, laps, stretch, gap, left };
}

// One real minute including the approach, the opening and the escape.
async function ten() {
  const world = await makeWorld(new Shown());
  world.resize(PICTURES.computer);
  const seed = 1000;
  const game = createRules({ read: () => JSON.stringify({ runs: 99, guests: ["pearl", "comet"] }), write() {} });
  const hand = createPlayer(HANDS.mouse.good, { by: "gap", at: 0.2, takes: 0.3, small: 0.4, free: 0.1 }, random(seed, 7));
  game.start(seed, PICTURES.computer);
  const frames = [];
  for (let i = 0; i < 60 * 60; i++) {
    hand.play(world, FRAME);
    const happened = world.step(FRAME);
    const { commands, events } = game.step(FRAME, happened, world.flight);
    for (const command of commands) world.do(command);
    hand.hear(events);
    frames.push({ events: [...happened, ...events], flight: snapshot(world.flight) });
  }
  const all = frames.flatMap(f => f.events);
  if (!all.some(e => e.kind === "escape" && e.comes === 1) || !all.some(e => e.kind === "arrived")) throw Error("Check the ten-lap run");
  return frames;
}

async function trace(name) {
  const scene = new Shown(), world = await makeWorld(scene);
  const long = ["run", "music", "effects"].includes(name);
  const chance = name === "missed" || name === "escape";
  // Seconds to the rim and fraction left behind. After six throws, let the tip fall in.
  const cuts = long ? [[0.8, 0.24], [0.14, 0.27], [0.5, 0.32], [0.17, 0.34], [0.11, 0.42], [0.13, 0.45]]
    : name === "late" ? [[0.1, 0.32]] : [];
  const frames = [];
  let launch = 0;
  let attempt;
  const seconds = long ? 60 : chance ? 18 : name === "again" ? 10 : 12;
  for (let i = 0; i < seconds * 60; i++) {
    const events = [];
    if (i === launch) {
      world.do({ kind: "clear" });
      // A fixed orbit keeps mix comparisons independent of the current rules.
      world.do({ kind: "hole", hole: { rim: 0.8, pull: 52, drain: 0.36, thins: 3, edge: chance ? 9 : undefined }, over: 0 });
      world.do({ kind: "launch", distance: 2.65, mass: 1, flavour: "", clockwise: true });
      events.push(start);
    }
    const f = world.flight;
    if (f && name === "early" && f.stretch >= 1.3 && f.mass === 1) cuts.push([Infinity, 0.32]);
    if (chance && !attempt && f && f.gap === 0 && f.left < 0.09) {
      const needs = f.free;
      events.push(...swipe(world, wayFor(name === "missed" ? 0.36 : 0.48, scene, f)));
      const shot = events.find(e => e.kind === "cut");
      if (!shot || needs > 0.5 || shot.mass < 0.5 || (shot.high >= 9) !== (name === "escape")) throw Error("Escape trace changed");
      attempt = { what: "escape", got: shot.high, goal: 9, gave: shot.tail, needs };
      if (name === "escape") {
        events.push({ ...close, seconds: shot.left, at: shot.at }, best,
          { kind: "escaped", at: shot.at, mass: shot.mass, holes: 1, laps: 1, flavour: "mint", isHome: true });
        frames.push({ events, flight: null });
        break;
      }
    } else if (f && cuts.length && f.left <= cuts[0][0]) {
      events.push(...swipe(world, wayFor(cuts.shift()[1], scene, f)));
    } else events.push(...world.step(FRAME));
    const shot = events.find(e => e.kind === "cut");
    if (shot) {
      const seconds = shot.left + (shot.gap > 0 ? 0.15 : 0);
      if (seconds < 0.3) events.push({ ...close, seconds, at: shot.at });
    }
    const flight = world.flight;
    if (chance) {
      const least = flight && !attempt && flight.gap < 1 && flight.stretch > 1.25 ? flight.free : 1;
      const near = attempt ? 0 : least <= 0.5 ? 1 : Math.max(0.2, 0.99 - (least - 0.5) * 3.16);
      events.push({ kind: "escape", least, most: 0.5, near });
    }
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
      events.push(attempt ? { ...over, nearest: attempt } : over);
      if (name === "again") launch = i + 16;
    }
    frames.push({ events, flight: snapshot(flight) });
  }
  if (chance && !attempt) throw Error("No opening for an escape");
  if (long) {
    const end = frames.findIndex(f => f.events.includes(over)) / 60;
    if (end < 57) throw Error("The scripted run needs retuning, swallowed at " + end);
  }
  return frames;
}

async function passage(long) {
  const frames = await trace("escape");
  for (let i = 1; i < 3.4 * 60; i++) frames.push({ events: [], flight: null });
  const next = await trace(long ? "run" : "lost");
  const count = (long ? 60 : 10) * 60 - frames.length;
  // Run the second orbit a little faster, preserving every event, to fit a minute.
  const pace = long ? next.length / count : 1;
  for (let i = 0; i < count; i++) {
    const step = next.slice(Math.round(i * pace), Math.round((i + 1) * pace));
    const events = i === 0 ? [arrived] : step.flatMap(f => f.events);
    if (i === 1) events.unshift(shots.launched);
    if (i === 280) events.push(guest);
    if (i === 315) events.push({ ...shots.ate, id: guest.id });
    if (i === 336 || i === 351) events.push({ ...shots.ate, id: i });
    if (i === 875) events.push(shots.jelly);
    if (i === 1270) events.push(shots.comet);
    if (i === 1340) events.push({ ...shots.ate, id: guest.id });
    frames.push({ events, flight: step.at(-1).flight });
  }
  return frames;
}

export async function script(name) {
  if (!takes.includes(name)) throw Error("No take " + name);
  if (name === "ten") return ten();
  if (name === "ring") {
    // Isolate the marks from the hole, the hand and the music. Each lap lasts 50 frames.
    return Array.from({ length: 600 }, (_, i) => {
      const comes = Math.min(1, i / 500);
      const events = i ? [] : [start];
      if (i && i <= 500 && i % 50 === 0) events.push({ ...shots.lap, time: i / 60, laps: i / 50 });
      events.push({ kind: "escape", comes, near: 0, least: 1, most: 0 });
      return { events, flight: null };
    });
  }
  if (name === "escape" || name === "journey") return passage(name === "journey");
  if (shotsOnly.includes(name) || name === "sweets") {
    const frames = Array.from({ length: 180 }, () => ({ events: [], flight: null }));
    frames[0].events.push(start);
    if (name === "small") frames[12].events.push({ ...rescue, mass: 0.12 }, close);
    if (shots[name]) frames[12].events.push({ ...shots[name], time: 0.2 });
    if (name === "rescue") frames[12].events.push(close);
    if (name === "sweets") for (let id = 0; id < 7; id++) frames[12 + id * 16].events.push({ ...shots.ate, id });
    if (name === "pearl" || name === "comet") frames[60].events.push({ ...shots.ate, id: guest.id });
    return frames;
  }
  if (name === "hole" || name === "hot" || name === "stress") {
    const stress = name === "stress";
    return Array.from({ length: stress ? 600 : 300 }, (_, i) => {
      const events = i ? [] : [start, { kind: "heat", level: name === "hole" ? 0 : 1 }];
      if (stress && i % 6 === 0) events.push(rescue, close, shots.fed, score, shots.blade);
      return { events, flight: { at, speed: at, tip: at, laps: 0, mass: 1, stretch: 1, gap: 1.35, left: Infinity } };
    });
  }
  return trace(name);
}
