import { createStage, type Stage } from "../render/stage.ts";
import { EYE } from "./feel.ts";
import { JellyWorld } from "./world.ts";

export interface WorldPage {
  readonly world: JellyWorld;
  readonly stage: Stage;
  /** Settles when there is something to be seen. Before that nothing is drawn. */
  readonly started: Promise<void>;
}

/** Puts a world on a canvas and fits it to the window. The caller has the clock and the fingers: `world.stroke`, `world.step`, `stage.render`. */
export function openWorld(canvas: HTMLCanvasElement): WorldPage {
  const stage = createStage(canvas, EYE), world = new JellyWorld(stage);
  const fit = (): void => {
    stage.resize(innerWidth, innerHeight, devicePixelRatio);
    world.resize({ x: stage.half.x, y: stage.half.y });
  };
  addEventListener("resize", fit);
  fit();
  return { world, stage, started: stage.start() };
}
