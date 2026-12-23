import { createFlatWorld, type FlatWorld } from "../rules/flat.ts";
import { createStage, FLAVOURS, type Stage } from "../render/index.ts";
import { EYE } from "../world/feel.ts";
import { Lumps } from "./lumps.ts";

/** The world without jelly, in the picture of the real one. */
export function openFlat(canvas: HTMLCanvasElement): { readonly world: FlatWorld; readonly stage: Stage; readonly started: Promise<void> } {
  const stage = createStage(canvas, EYE), world = createFlatWorld({ x: 1, y: 1 }), lumps = new Lumps(stage, world, { flavour: FLAVOURS[0]! }), { step } = world;
  const fit = (): void => {
    stage.resize(innerWidth, innerHeight, devicePixelRatio);
    world.half = { x: stage.half.x, y: stage.half.y };
  };
  addEventListener("resize", fit);
  fit();
  world.step = (real) => {
    const events = step(real);
    lumps.show();
    return events;
  };
  return { world, stage, started: stage.start() };
}
