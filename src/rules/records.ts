/** What stays after a run. The page gives a place to keep it, such as the storage of the browser. */
export interface Keep {
  read(): string | null;
  write(text: string): void;
}

export interface Best {
  readonly score: number;
  readonly laps: number;
  /** The farthest that a throw has gone, in metres from the hole. */
  readonly throw: number;
}

export interface Records {
  /** Runs that were played to the end. */
  readonly runs: number;
  readonly best: Best;
  add(run: Best): void;
}

const count = (value: unknown): number => (typeof value === "number" && value > 0 && Number.isFinite(value) ? value : 0);

export function createRecords(keep?: Keep): Records {
  let runs = 0, best: Best = { score: 0, laps: 0, throw: 0 };
  try {
    // Nobody can trust what a storage gives back, so anything odd in it counts as nothing.
    const found = JSON.parse(keep?.read() ?? "{}") as Partial<Record<"runs" | keyof Best, unknown>> | null;
    runs = count(found?.runs);
    best = { score: count(found?.score), laps: count(found?.laps), throw: count(found?.throw) };
  } catch {
    // As if nobody had played.
  }
  return {
    get runs() {
      return runs;
    },
    get best() {
      return best;
    },
    add(run) {
      runs++;
      best = { score: Math.max(best.score, run.score), laps: Math.max(best.laps, run.laps), throw: Math.max(best.throw, run.throw) };
      keep?.write(JSON.stringify({ runs, ...best }));
    },
  };
}
