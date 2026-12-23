import { describe, expect, it } from "vitest";
import type { GameEvent } from "../contract.ts";
import { Flow, type Phase } from "./flow.ts";

const over: GameEvent = { kind: "run", phase: "over", score: 0, best: 0, laps: 0 };
const escaped: GameEvent = { kind: "escaped", at: { x: 0, y: 0 }, mass: 0.5, holes: 1, laps: 3, flavour: "melon", isHome: true };
const arrived: GameEvent = { kind: "arrived", number: 2, change: "hungrier", hunger: 0.3, laps: 3 };

describe("where the game is", () => {
  it("begins with the title, where a touch starts a run and nothing that happens ends it", () => {
    const flow = new Flow();
    flow.hear([escaped, over], 1);
    expect(flow.phase).toBe("title");
    expect(flow.touch).toBe("begin");
    flow.begin();
    expect(flow.touch).toBe("cut");
  });

  it("cuts while a jelly flies, and does nothing while it is on its way to the next hole", () => {
    const seen: Phase[] = [], flow = new Flow((phase) => seen.push(phase));
    flow.begin();
    flow.hear([escaped], 1);
    expect(flow.touch).toBe(null);
    flow.hear([arrived], 1);
    expect(flow.touch).toBe("cut");
    expect(seen).toEqual(["flying", "escaped", "flying"]);
  });

  it("begins the next run with a touch after the end, but not with the end of the last swipe", () => {
    const flow = new Flow();
    flow.begin();
    flow.hear([over], 1);
    expect(flow.touch).toBe(null);
    flow.hear([], 0.3);
    expect(flow.touch).toBe("begin");
    flow.begin();
    expect(flow.touch).toBe("cut");
  });
});
