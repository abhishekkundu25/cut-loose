/**
 * Plays runs with players made of code: `node src/rules/tune.ts [runs] [mouse|thumb]`. Prints what a designer wants to know:
 * whether daring pays, whether anybody gets far without a look, and how far apart hands are.
 */
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import type { World } from "../contract.ts";
import { createPlayer, createScribbler, HANDS, PERFECT, type Hand, type Nerve, type Skill } from "./players.ts";
import { random } from "./random.ts";
import { playRun, type Picture, type Report } from "./runs.ts";
import { TUNING, type Tuning } from "./tuning.ts";

export interface Job {
  readonly hand: Hand;
  readonly nerve: Nerve | "scribbles";
  readonly picture: Picture;
  readonly tuning?: Tuning;
}

/** Ways to play. Of each kind the best one counts, so that nobody can say that it was only played badly. */
export const WAYS: Record<string, readonly Nerve[]> = {
  dares: [0.35, 0.2, 0.1].flatMap((at) => [[0.3, 0.3], [0.25, 0.45], [0.35, 0.5]].map(([takes, small]) => ({ by: "gap", at, takes: takes!, small: small! }) as const)),
  early: [[0.35, 0.35], [0.45, 0.45], [0.4, 0.55]].map(([takes, small]) => ({ by: "stretch", at: 1.25, takes: takes!, small: small! })),
  "last moment": [0.3, 0.4].map((takes) => ({ by: "gap", at: -0.05, takes })),
  "smallest tail": [0.35, 0.15].map((at) => ({ by: "gap", at, takes: 0.13 })),
  "largest tail": [0.35, 0.15].map((at) => ({ by: "gap", at, takes: 0.62 })),
  "again at the top": [0.35, 0.15].flatMap((at) => [[0.3, 0.3], [0.25, 0.45]].map(([takes, small]) => ({ by: "top", at, takes: takes!, small: small! }) as const)),
  "by the clock": [1.5, 2, 2.7, 3.5, 4.5, 6].flatMap((at) => [0.3, 0.45].map((takes) => ({ by: "clock", at, takes }) as const)),
  "by laps": [0.6, 1, 1.5, 2].flatMap((at) => [0.3, 0.45].map((takes) => ({ by: "laps", at, takes }) as const)),
};

/** Tells a thread that it is to play on the flat world. Others bring their own. */
const FLAT = "flat";

/** What a thread gets to do. */
export interface Task {
  readonly job: Job;
  readonly seeds: readonly number[];
}
/** `world` makes another one than the flat world. */
export const play = ({ job: { hand, nerve, picture, tuning }, seeds }: Task, world?: (picture: Picture) => World): Report[] =>
  seeds.map((seed) => {
    const dice = random(seed, 7);
    return playRun(nerve === "scribbles" ? createScribbler(dice) : createPlayer(hand, nerve, dice), seed, { picture, ...(tuning && { tuning }), ...(world && { world: world(picture) }) });
  });

/** On a few threads, because others work on the same machine. `player` is a file that plays the tasks it gets. */
export async function many(jobs: readonly Job[], runs: number, player?: URL): Promise<Report[][]> {
  const PART = 10, parts = jobs.flatMap((job, of) => Array.from({ length: Math.ceil(runs / PART) }, (_, i) => ({ of, i, job, seeds: Array.from({ length: Math.min(PART, runs - i * PART) }, (_, k) => 1000 + i * PART + k) })));
  const done: Report[][][] = jobs.map(() => []);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
      const worker = new Worker(player ?? new URL(import.meta.url), { workerData: player ? null : FLAT });
      worker.setMaxListeners(0);
      for (let k = next++; k < parts.length; k = next++) {
        const { of, i, job, seeds } = parts[k]!;
        done[of]![i] = await new Promise<Report[]>((resolve, reject) => {
          worker.once("message", resolve);
          worker.once("error", reject);
          worker.postMessage({ job, seeds } satisfies Task);
        });
      }
      await worker.terminate();
    }),
  );
  return done.map((parts) => parts.flat());
}

export const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export const at = (list: readonly number[], share: number): number => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(share * list.length))] ?? NaN;
/** By how much a mean may be off, for two of three times. */
export const error = (list: readonly number[]) => Math.sqrt(mean(list.map((a) => (a - mean(list)) ** 2)) / Math.max(1, list.length - 1));
export const tell = ({ by, at, takes, small = takes }: Nerve) => `${by} ${at}, ${100 * takes}${small === takes ? "" : `-${100 * small}`}%`;

export function describe(name: string, how: string, reports: readonly Report[], than: number): string {
  const laps = reports.map(({ laps }) => laps), cuts = reports.flatMap(({ cuts }) => cuts), ends = (why: Report["why"]) => Math.round((100 * reports.filter((run) => run.why === why).length) / reports.length);
  return [
    name.padEnd(18), how.padEnd(18), `${mean(laps).toFixed(1).padStart(5)} ± ${error(laps).toFixed(1)} laps`, (mean(laps) / than).toFixed(2), `(${[0.1, 0.5, 0.9].map((share) => at(laps, share).toFixed(0)).join(" / ")})`.padEnd(15), `${mean(reports.map(({ lasts }) => lasts)).toFixed(0).padStart(3)} s`,
    `cuts ${mean(reports.map(({ cuts }) => cuts.length)).toFixed(1).padStart(4)}`, `every ${[0.1, 0.5, 0.9].map((share) => at(cuts.map(({ after }) => after), share).toFixed(1)).join(" / ")} s`, `high ${[0.5, 0.9].map((share) => at(cuts.map(({ high }) => high), share).toFixed(1)).join(" / ")}`,
    `mass ${mean(reports.map(({ mass }) => mass)).toFixed(2)}`, `away ${(100 * mean(reports.map(({ away, lasts }) => away / lasts))).toFixed(0)}%`, `late ${ends("late")} small ${ends("small")} far ${ends("far")}${ends("time") ? ` NO END ${ends("time")}` : ""}`,
  ].join("  ");
}

/**
 * Prints what each way to play earns. The arguments are how many runs, `mouse` or `thumb`, `--ways` with only some of them,
 * `--tuning` with other numbers, and `--json` with a file for all runs.
 */
export async function table(given: readonly string[], player?: URL): Promise<void> {
  const args = [...given], option = (name: string) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
  const change = JSON.parse(option("--tuning") ?? "{}") as Partial<Tuning>, only = option("--ways")?.split(","), json = option("--json");
  const tuning: Tuning = { ...TUNING, ...change, hole: { ...TUNING.hole, ...change.hole }, sweets: { ...TUNING.sweets, ...change.sweets } };
  const [runs = "40", device = "mouse"] = args as [string?, (keyof typeof HANDS)?], picture: Picture = device === "thumb" ? "phone" : "computer", hands = HANDS[device], began = Date.now();
  const kinds: { name: string; hand: Hand; nerves: readonly (Nerve | "scribbles")[] }[] = [
    ...Object.entries(WAYS).map(([name, nerves]) => ({ name, hand: hands.average, nerves })), ...(["beginner", "good"] as const satisfies readonly Skill[]).map((skill) => ({ name: skill, hand: hands[skill], nerves: WAYS.dares! })),
    { name: "never wrong", hand: PERFECT, nerves: WAYS.dares! }, { name: "scribbles", hand: hands.average, nerves: ["scribbles"] },
  ];
  const jobs = kinds.filter(({ name }) => !only || only.includes(name)).flatMap(({ name, hand, nerves }) => nerves.map((nerve) => ({ name, nerve, hand })));
  const all = await many(jobs.map(({ nerve, hand }) => ({ nerve, hand, picture, tuning })), Number(runs), player), best = new Map<string, number>(), laps = all.map((reports) => mean(reports.map(({ laps }) => laps)));
  jobs.forEach(({ name }, i) => best.set(name, laps[i]! > (laps[best.get(name) ?? -1] ?? -1) ? i : best.get(name)!));
  const most = laps[best.values().next().value!]!;
  for (const [name, i] of best) console.log(describe(name, jobs[i]!.nerve === "scribbles" ? "" : tell(jobs[i]!.nerve as Nerve), all[i]!, most));
  if (json) writeFileSync(json, JSON.stringify(jobs.map((job, i) => ({ ...job, reports: all[i] }))));
  console.log(`${runs} runs each, ${((Date.now() - began) / 1000).toFixed(0)} s`);
}

if (workerData === FLAT) parentPort!.on("message", (task: Task) => parentPort!.postMessage(play(task)));
// A thread has its own file as the first argument too.
else if (isMainThread && process.argv[1] === import.meta.filename) await table(process.argv.slice(2));
