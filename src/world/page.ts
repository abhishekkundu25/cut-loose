import { createStage, type Stage } from "../render/stage.ts";
import { EYE, LAUNCH } from "./feel.ts";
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
  // While the graphics card gets ready anyway.
  const started = stage.start();
  setTimeout(rehearse, 0);
  return { world, stage, started };
}

/** The first cuts and meals take many times as long as any other, until the browser has made fast code of them. So some are made in a world that nobody sees. */
function rehearse(): void {
  const world = new JellyWorld({ addBody() {}, updateBody() {}, removeBody() {} });
  for (let round = 0; round < 4; round++) {
    world.do({ kind: "launch", distance: LAUNCH, mass: 1, flavour: "", clockwise: true });
    world.stroke("start", { x: -1.5, y: LAUNCH - 0.15 });
    world.stroke("end", { x: 1.5, y: LAUNCH - 0.15 });
    world.step(1 / 60);
    const { at, speed } = world.flight!;
    world.do({ kind: "morsel", id: round, at: { x: at.x, y: at.y + 0.5 }, speed, mass: 0.2 });
    for (let i = 0; i < 10; i++) world.step(1 / 60), void world.flight;
  }
}
