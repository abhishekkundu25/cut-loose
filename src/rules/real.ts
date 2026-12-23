/** Plays on real jelly what a thread is told to, for `node scripts/rules-real.mjs`. */
import { parentPort } from "node:worker_threads";
import type { World } from "../contract.ts";
import { JellyWorld, type Scene } from "../world/index.ts";
import { PICTURES } from "./runs.ts";
import { play, type Task } from "./tune.ts";

const nobody: Scene = new Proxy({} as Scene, { get: () => () => {} });

parentPort!.on("message", (task: Task) =>
  parentPort!.postMessage(
    play(task, (picture): World => {
      const world = new JellyWorld(nobody);
      world.resize(PICTURES[picture]);
      // A second jelly flies ahead of each one to tell how long there is left. No player may know that, and it takes most of the time.
      Object.assign(Reflect.get(world, "scout") as object, { left: () => Infinity, follow() {} });
      return world;
    }),
  ),
);
