import { openWorld } from "./page.ts";

/** The world alone, for scripts: nothing moves until somebody calls `world.step` and `stage.render`. See docs/world.md. */
Object.assign(window, openWorld(document.querySelector<HTMLCanvasElement>("#scene")!));
