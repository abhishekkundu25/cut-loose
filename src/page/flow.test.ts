import { describe, expect, it } from "vitest";
import type { GameEvent } from "../contract.ts";
import { Flow } from "./flow.ts";

const run = (phase: "ready" | "start" | "over"): GameEvent => ({ kind: "run", phase, score: 0, best: 0, laps: 0 });
const escaped: GameEvent = { kind: "escaped", at: { x: 0, y: 0 }, mass: 0.5, holes: 1, laps: 3, flavour: "melon", isHome: true };
const arrived: GameEvent = { kind: "arrived", number: 2, change: "hungrier", hunger: 0.3, laps: 3 };

describe("where a run is", () => {
  it("cuts while a jelly flies, and does nothing while it is on its way to the next hole", () => {
    const flow = new Flow();
    flow.hear([run("ready"), run("start")], 1);
    expect(flow.touch).toBe("cut");
    flow.hear([escaped], 1);
    expect(flow.touch).toBe(null);
    flow.hear([arrived], 1);
    expect(flow.touch).toBe("cut");
  });

  it("begins the next run with a touch after the end, but not with the end of the last swipe", () => {
    const flow = new Flow();
    flow.hear([run("over")], 1);
    expect(flow.touch).toBe(null);
    flow.hear([], 0.3);
    expect(flow.touch).toBe("begin");
    flow.hear([run("ready")], 0);
    expect(flow.touch).toBe("cut");
  });
});
