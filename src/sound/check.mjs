import { rate as bankRate } from "./bank";
import { Mixer, loadPlayer } from "./mix";
import { Score } from "./score";
import playerUrl from "./player.ts?worker&url";

const seed = Number(new URLSearchParams(location.search).get("seed") ?? 34777);
const rate = 48000;
const bank = new Promise((resolve, reject) => {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => {
    worker.terminate();
    resolve(data);
  };
  worker.onerror = e => reject(Error(e.message));
  worker.postMessage(seed);
});

async function setup(seconds, native, music = 1, effects = 1) {
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  if (!native && !await loadPlayer(ctx)) throw Error("AudioWorklet did not load");
  const mixer = new Mixer(ctx, await bank, seed, !native, { music, effects, muted: false });
  return { mixer, ctx, score: new Score(mixer, seed) };
}

async function checkPause(native) {
  const { ctx, mixer } = await setup(4, native);
  mixer.frame(0);
  mixer.play("tine", 0, 0.3, 1, 0, 2, "music");
  mixer.play("bead", 0.85, 0.4, 1, 0, 4);
  mixer.play("bead", 1.35, 0.4, 1, 0, 4, "record");
  mixer.flush();
  mixer.pause(0.25);
  mixer.pause(0.4);
  mixer.preview("effects", 0.7, 0.6);
  mixer.preview("music", 0.8, 1.17);
  mixer.resume(2);
  mixer.resume(2.1);
  const clock = mixer.frame(2.2);
  mixer.cancel("record", clock);
  mixer.flush();
  await mixer.queued();
  const pcm = (await ctx.startRendering()).getChannelData(0);
  const peak = t => pcm.slice(t * rate, (t + 0.075) * rate).reduce((p, x) => Math.max(p, Math.abs(x)), 0);
  const checks = { clock, held: peak(0.4), button: peak(0.6), slider: peak(1.17),
    resume: peak(2), pending: peak(2.6), cancelled: peak(3.1) };
  if (Math.abs(clock - 0.45) > 0.001 || checks.held > 0.0001 || checks.button < 0.04 ||
      checks.slider < 0.04 || checks.resume < 0.05 || checks.pending < 0.2 || checks.cancelled > 0.065) {
    throw Error(JSON.stringify(checks));
  }
  return checks;
}

// AudioWorkletGlobalScope has no stopwatch. Run its built processor against the very same
// messages and 128-sample blocks on this test page, including the port handler in its time.
let Processor;
async function probe(mixer) {
  if (!Processor) {
    window.sampleRate = rate;
    window.AudioWorkletProcessor = class { port = {} };
    window.registerProcessor = (_, C) => { Processor = C; };
    await import(/* @vite-ignore */ playerUrl);
  }
  const sampler = new Processor({ processorOptions: { bank: await bank, rate: bankRate } });
  const port = mixer.player.port;
  const post = port.postMessage.bind(port);
  let pending = [];
  port.postMessage = data => {
    post(data);
    pending = data.slice();
  };
  const outputs = Array.from({ length: 2 }, () => [new Float32Array(128), new Float32Array(128)]);
  window.currentFrame = 0;
  return frame => {
    if (pending.length) {
      sampler.port.onmessage({ data: pending });
      pending = [];
    }
    while (window.currentFrame < (frame + 1) * rate / 60) {
      for (const [l, r] of outputs) { l.fill(0); r.fill(0); }
      sampler.process([], outputs);
      window.currentFrame += 128;
    }
  };
}

function summary(times) {
  times.sort((a, b) => a - b);
  return { mean: times.reduce((a, b) => a + b) / times.length, p95: times[Math.floor(times.length * 0.95)], worst: times.at(-1) };
}

async function render(name, frames, native, pace) {
  if (pace) frames.length = Math.min(frames.length, 600);
  const music = ["music", "run", "ten", "journey", "escape", "missed", "early", "late", "lost", "again", "stress"].includes(name) ? 1 : 0;
  const { ctx, mixer, score } = await setup(frames.length / 60, native, music, name === "music" ? 0 : 1);
  const process = pace && !native ? await probe(mixer) : undefined;
  const times = [], work = [];
  const started = performance.now();
  for (let i = 0; i < frames.length; i++) {
    if (pace) {
      do { await new Promise(requestAnimationFrame); } while (performance.now() < started + i * 1000 / 60 - 1);
    }
    const start = performance.now();
    const time = mixer.frame(i / 60);
    if (i === 12 && (name === "button" || name === "denied")) score.button(time, name === "button");
    score.hear(frames[i].events, time, frames[i].flight);
    mixer.flush();
    if (pace) {
      const end = performance.now();
      process?.(i);
      work.push(performance.now() - end);
      times.push(end - start);
    }
  }
  if (pace) return { fps: frames.length * 1000 / (performance.now() - started),
    hear: summary(times), processor: process ? summary(work) : undefined };
  await mixer.queued();
  const buffer = await ctx.startRendering();
  const l = buffer.getChannelData(0), r = buffer.getChannelData(1);
  const pcm = new Int16Array(2 * l.length);
  let peak = 0;
  for (let i = 0; i < l.length; i++) {
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    pcm[i * 2] = Math.round(l[i] * 32767);
    pcm[i * 2 + 1] = Math.round(r[i] * 32767);
  }
  if (!(peak > 0 && peak < 1)) throw Error("Bad sample peak " + peak);
  function level(from, to) {
    const samples = pcm.subarray(Math.round(2 * rate * from), Math.round(2 * rate * to));
    return Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
  }
  if (name === "ring") {
    frames.forEach(({ events }, i) => {
      const t = i / 60;
      if (events.some(e => e.kind === "lap") && level(t, t + 0.12) <= 2 * level(t - 0.12, t)) throw Error("Missing mark at " + t);
    });
  }
  if (name === "escape" || name === "journey" || name === "ten") {
    const cut = frames.findIndex(f => f.events.some(e => e.kind === "escaped")) / 60;
    const rms = (from, to) => level(cut + from, cut + to);
    const chord = rms(0.22, 0.68), hold = rms(0.11, 0.19), hush = rms(1.57, 2.09);
    if (cut < 0 || chord < 4 * Math.max(hold, hush) || rms(3.4, 3.8) < 3 * hush) throw Error("Missing contrast in the escape");
  }
  if (name === "cut" || name === "rescue" || name === "small") {
    const delay = pcm.findIndex(v => Math.abs(v) > 32) / (2 * rate) - 0.2;
    if (delay < 0 || delay >= 1 / 60) throw Error("Cut onset outside event frame: " + delay);
  }
  if (name === "lost" || name === "again") {
    const death = frames.findIndex(f => f.events.some(e => e.kind === "swallowed")) / 60;
    const soundAfter = t => pcm.subarray(Math.round(2 * rate * (death + t))).some(x => Math.abs(x) > 1);
    if (death < 0 || soundAfter(0.5) !== (name === "again")) throw Error("Unexpected ending or restart");
  }
  const bytes = new Uint8Array(pcm.buffer);
  let encoded = "";
  for (let i = 0; i < bytes.length; i += 24576) {
    encoded += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  }
  return encoded;
}

window.suite = { render, checkPause };
