import { describe, expect, it } from "vitest";
import type { GameEvent } from "../contract.ts";
import { createFlatWorld } from "./flat.ts";
import { createCircler, createPlayer, createScribbler, HANDS, PERFECT, type Hand, type Nerve, type Player } from "./players.ts";
import { random } from "./random.ts";
import { createRules } from "./rules.ts";
import { PICTURES, playRun } from "./runs.ts";

const FRAME = 1 / 60, RUNS = 24, LONGEST = 150;
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const seeds = Array.from({ length: RUNS }, (_, i) => 500 + i), { average, beginner } = HANDS.mouse;
const laps = (nerve: Nerve, hand: Hand = average) => mean(seeds.map((seed) => playRun(createPlayer(hand, nerve, random(seed, 7)), seed, { longest: LONGEST }).laps));

const DARES: Nerve = { by: "gap", at: 0.2, takes: 0.34 };

describe("daring well is the best way to play", () => {
  const best = laps(DARES);

  it("and nobody gets two thirds as far without a look, not even with a perfect hand", () => {
    for (const at of [1.5, 2, 2.7, 3.5]) expect(laps({ by: "clock", at, takes: 0.35 }, PERFECT), `every ${at} seconds`).toBeLessThan((2 / 3) * best);
    for (const at of [0.6, 1, 1.5]) expect(laps({ by: "laps", at, takes: 0.35 }, PERFECT), `every ${at} laps`).toBeLessThan((2 / 3) * best);
    const blind = (player: (seed: number) => Player) => mean(seeds.map((seed) => playRun(player(seed), seed, { longest: LONGEST }).laps));
    expect(blind((seed) => createScribbler(random(seed, 7))), "scribbles").toBeLessThan(best / 3);
    for (const out of [1.7, 2.1]) for (const lifts of [undefined, 0.4]) expect(blind((seed) => createCircler({ by: "circles", out, turns: 0.9, ...(lifts && { lifts }) }, random(seed, 7))), `circles at ${out} m${lifts ? ", lifted" : ""}`).toBeLessThan(best / 2);
  });

  it("too early, too late, too little and too much are all clearly worse", () => {
    for (const [name, nerve, part] of [
      ["early", { by: "stretch", at: 1.25, takes: 0.35, small: 0.4 }, 0.75], ["early and again at the top", { by: "top", at: 0.8, takes: 0.35 }, 0.6], ["last moment", { by: "gap", at: -0.05, takes: 0.3 }, 0.6],
      ["smallest tail", { by: "gap", at: 0.3, takes: 0.13 }, 0.4], ["largest tail", { by: "gap", at: 0.3, takes: 0.62 }, 0.7],
    ] as const satisfies readonly (readonly [string, Nerve, number])[]) expect(laps(nerve), name).toBeLessThan(part * best);
  });

  it("a steadier hand gets visibly more, most of all with a thumb", () => {
    expect(laps(DARES, beginner)).toBeLessThan(0.95 * best);
    const thumb = (["beginner", "average", "good"] as const).map((skill) => laps(DARES, HANDS.thumb[skill])) as [number, number, number];
    expect(thumb[1]).toBeGreaterThan(1.25 * thumb[0]);
    expect(thumb[2]).toBeGreaterThan(1.1 * thumb[1]);
  });
});

it("one who goes for the edge gets away now and then, and one who cuts early never does", () => {
  const part = (nerve: Nerve) => mean(seeds.map((seed) => (playRun(createPlayer(average, nerve, random(seed, 7)), seed, { longest: LONGEST }).holes > 0 ? 1 : 0)));
  expect(part({ ...DARES, free: 0 })).toBeGreaterThan(0.1);
  expect(part({ by: "stretch", at: 1.25, takes: 0.4 })).toBeLessThan(0.1);
});

/** Whether something happens in a run before it is over. */
function follow(hand: Hand, seed: number, until: (heard: readonly GameEvent[]) => boolean): boolean {
  const world = createFlatWorld(PICTURES.computer), rules = createRules(), player = createPlayer(hand, DARES, random(seed, 7));
  rules.start(seed, PICTURES.computer);
  for (let time = 0; time < 90; time += FRAME) {
    player.play(world, FRAME);
    const heard = world.step(FRAME), { commands, events } = rules.step(FRAME, heard, world.flight);
    for (const command of commands) world.do(command);
    if (until(heard)) return true;
    if (events.some((event) => event.kind === "run" && event.phase === "over")) return false;
  }
  return false;
}
const part = (tries: number, works: (seed: number) => boolean) => Array.from({ length: tries }, (_, seed) => works(seed)).filter(Boolean).length / tries;

describe("for a beginner", () => {
  it("the first cut nearly always throws the jelly", () => {
    expect(part(60, (seed) => follow(beginner, seed, (heard) => heard.some(({ kind }) => kind === "top")))).toBeGreaterThan(0.85);
  });

  it("no size is hopeless: also one that was cut to a third often gets large again", () => {
    let small = 0, large = 0;
    for (let seed = 0; seed < 100; seed++) {
      const { cuts } = playRun(createPlayer(beginner, DARES, random(seed, 7)), seed, { longest: LONGEST }), k = cuts.findIndex(({ mass }) => mass < 0.35 && mass > 0.2);
      if (k < 0) continue;
      small++;
      if (cuts.slice(k + 1).some(({ mass, tail }) => mass / (1 - tail) > 0.6)) large++;
    }
    expect(small).toBeGreaterThan(50);
    expect(large / small).toBeGreaterThan(0.3);
  });
});
