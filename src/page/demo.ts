import type { World } from "../contract.ts";
import { createPlayer, HANDS, type Player } from "../rules/players.ts";
import { random } from "../rules/random.ts";

/** The hand that plays behind the title and shows how it goes. It waits long and gives up a third, so that its throws are great. */
export function createDemo(world: World, stroke: World["stroke"]): { play(dt: number): void } {
  const player: Player = createPlayer(HANDS.mouse.good, { by: "gap", at: 0.3, takes: 0.4, small: 0.3 }, random(Math.floor(1e9 * Math.random())));
  // It sees the same world, but one also sees its finger.
  const seen: World = Object.create(world, { stroke: { value: stroke } });
  return { play: (dt) => player.play(seen, dt) };
}
