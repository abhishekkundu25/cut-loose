import { afterEach, expect, it, vi } from "vitest";
import { createSound } from ".";
const at = { x: 0, y: 2.3 };
const start = { kind: "run", phase: "start", score: 0, best: 0, laps: 0 } as const;
const cut = { kind: "cut", time: 0, at, from: at, to: at, speed: 14, stroke: 1, tail: 0.3,
  mass: 0.7, stretch: 2.1, gap: 0.1, left: 0.1, high: 5, before: 2 } as const;

const play = vi.fn();
vi.mock("./mix", async load => ({
  ...await load<typeof import("./mix")>(),
  Mixer: class {
    play = play;
    frame() { return 0; }
    cancel() {}
    follow() {}
    blade() {}
    quiet() {}
    flush() {}
  },
}));

class Device {
  state = "suspended";
  currentTime = 0;
  onstatechange?: () => void;
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
  async close() { this.state = "closed"; }
}

function page() {
  const device = new Device();
  const opened = vi.fn();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", doc);
  const worker = { postMessage() {}, terminate() {}, onmessage: (_: { data: object }) => {} };
  vi.stubGlobal("Worker", class { constructor() { return worker; } });
  vi.stubGlobal("AudioContext", class { constructor() { opened(); return device; } });
  return { device, opened, doc, worker, sound: createSound(42) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("opens once during loading, stays silent until a gesture and closes on disposal", () => {
  const { device, opened, sound } = page();
  sound.hear([{ kind: "run", phase: "ready", score: 0, best: 0, laps: 0 }], 0);
  sound.setMuted(true);
  sound.button();
  expect(opened).toHaveBeenCalledOnce();
  expect(device.state).toBe("suspended");
  sound.unlock();
  sound.unlock();
  expect(opened).toHaveBeenCalledOnce();
  expect(device.state).toBe("running");
  sound.dispose();
  window.dispatchEvent(new Event("pointerdown"));
  sound.unlock();
  expect(device.state).toBe("closed");
  expect(opened).toHaveBeenCalledOnce();
});

it("resumes after interruptions and waits out a hidden tab or frozen page", () => {
  const { device, doc, sound } = page();
  sound.unlock();
  device.state = "interrupted";
  device.onstatechange?.();
  expect(device.state).toBe("running");
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  device.onstatechange?.();
  expect(device.state).toBe("suspended");
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(device.state).toBe("running");
  window.dispatchEvent(new Event("pagehide"));
  device.onstatechange?.();
  window.dispatchEvent(new Event("focus"));
  expect(device.state).toBe("suspended");
  window.dispatchEvent(new Event("pageshow"));
  expect(device.state).toBe("running");
  sound.dispose();
});

it("can pause before unlock and keeps a visible device available for controls", () => {
  const { device, doc, opened, sound } = page();
  sound.resume();
  sound.pause();
  sound.pause();
  expect(opened).toHaveBeenCalledOnce();
  expect(device.state).toBe("suspended");
  sound.unlock();
  sound.button();
  sound.setMusic(0.5);
  sound.setEffects(0.8);
  expect(device.state).toBe("running");
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  sound.resume();
  sound.resume();
  expect(device.state).toBe("suspended");
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(device.state).toBe("running");
  sound.dispose();
});

it("keeps a first cut during unlock but never replays a swipe from a hidden tab", async () => {
  const { sound, worker, doc } = page();
  sound.unlock();
  sound.hear([start, cut], 1 / 60);
  worker.onmessage({ data: {} });
  await Promise.resolve();
  expect(play.mock.calls.some(([name]) => name === "snap")).toBe(true);
  play.mockClear();
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  sound.hear([cut], 1 / 60);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  sound.hear([], 1 / 60);
  expect(play.mock.calls.some(([name]) => name === "snap")).toBe(false);
  sound.dispose();
});

it("stays asleep across focus and visibility changes before the first gesture", async () => {
  const { device, doc, worker, sound } = page();
  worker.onmessage({ data: {} });
  await Promise.resolve();
  for (const event of ["pageshow", "focus", "pointerup"]) window.dispatchEvent(new Event(event));
  doc.dispatchEvent(new Event("visibilitychange"));
  device.onstatechange?.();
  sound.hear([start, cut], 0);
  expect(play).not.toHaveBeenCalled();
  expect(device.state).toBe("suspended");
  sound.dispose();
});

it("submits the first cut once on its frame when the browser requires finger-up", async () => {
  const activation = { hasBeenActive: false };
  vi.stubGlobal("navigator", { userActivation: activation });
  const { device, worker, sound } = page();
  const resume = vi.spyOn(device, "resume");
  worker.onmessage({ data: {} });
  await Promise.resolve();
  sound.unlock();
  sound.hear([cut, start], 1 / 60);
  expect(resume).not.toHaveBeenCalled();
  expect(play.mock.calls.filter(([name]) => name === "snap")).toHaveLength(1);
  activation.hasBeenActive = true;
  window.dispatchEvent(new Event("touchend"));
  device.onstatechange?.();
  expect(device.state).toBe("running");
  expect(play.mock.calls.filter(([name]) => name === "snap")).toHaveLength(1);
  sound.dispose();
});

it("replaces a pre-opened device that never woke on the previous gesture, reusing its samples", async () => {
  const { worker, device, sound } = page();
  vi.spyOn(device, "resume").mockImplementation(async () => {});
  worker.onmessage({ data: {} });
  await Promise.resolve();
  sound.unlock();
  expect(device.state).toBe("suspended");
  const next = new Device();
  vi.stubGlobal("AudioContext", class { constructor() { return next; } });
  sound.unlock();
  await Promise.resolve();
  expect(device.state).toBe("closed");
  expect(next.state).toBe("running");
  sound.hear([cut], 1 / 60);
  expect(play.mock.calls.filter(([name]) => name === "snap")).toHaveLength(1);
  sound.dispose();
});

it("keeps the whole first cut if the sample worker finishes during the swipe", async () => {
  vi.stubGlobal("navigator", { userActivation: { hasBeenActive: false } });
  const { worker, sound } = page();
  sound.unlock();
  sound.hear([start, cut], 1 / 60);
  worker.onmessage({ data: {} });
  await Promise.resolve();
  const cues = play.mock.calls.map(([name]) => name);
  expect(cues).toContain("snap");
  expect(cues).toContain("recoil");
  expect(cues.filter(name => name === "wing")).toHaveLength(2);
  sound.dispose();
});
