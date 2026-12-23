import type { Flight as Air, Flyer } from "../arena/flight.ts";
import type { Hole } from "../contract.ts";
import { REEL, SINK, SOFT, STEP } from "./feel.ts";

/** The pull and the rim of a hole, and what it takes from the speed at each distance. */
type Pull = Pick<Hole, "pull" | "rim" | "drain" | "thins">;

/**
 * Moves all jelly there is on by `dt`. Every point of it gets the pull at its own place, in every step, and that is all that moves
 * it but the drain. `isLost` tells what the hole may reel in, once it has hold of a part of it.
 */
export function fly(air: Air, hole: Pull, dt: number, isLost: (body: Flyer) => boolean): void {
  const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6)), h = dt / steps, bodies = [...air.bodies.values()], { drain, thins = 0, rim } = hole;
  for (const body of bodies) body.drag = drain / Math.max(rim, farOut(body)) ** thins;
  // Half of the pull before the first step and half after the last one, which keeps the energy of an orbit.
  for (const body of bodies) tug(air, body, hole, h / 2, isLost(body));
  for (let i = 1; i <= steps; i++) {
    air.step(1, h, SOFT);
    for (const body of bodies) tug(air, body, hole, i < steps ? h : h / 2, isLost(body));
  }
}

/** What has gone in sinks to the middle, whatever hangs on it, and stays there. */
function tug(air: Air, body: Flyer, { pull, rim }: Pull, dt: number, isLost: boolean): void {
  const sink = SINK / rim, slows = isLost ? Math.min(1, REEL * dt) : 0;
  air.push(body, (x, y, z, v, i) => {
    const square = x * x + y * y + z * z;
    if (square < rim * rim) {
      v[i] = -sink * x, v[i + 1] = -sink * y, v[i + 2] = -sink * z;
      return;
    }
    const force = (-pull * dt) / (square * Math.sqrt(square));
    v[i]! += force * x;
    v[i + 1]! += force * y;
    v[i + 2]! += force * z;
    if (slows === 0) return;
    const around = (slows * (x * v[i + 1]! - y * v[i]!)) / (x * x + y * y);
    v[i]! += around * y;
    v[i + 1]! -= around * x;
  });
}

/** How far its middle is from that of the hole. */
export const farOut = ({ middle: [x, y] }: Flyer): number => Math.hypot(x, y);
