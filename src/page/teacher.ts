import type { Cause, Flight, GameEvent, Spot, Twist } from "../contract.ts";
import { SPARE } from "../picture/feel.ts";
import { TUNING } from "../rules/tuning.ts";
import type { Lesson } from "./words.ts";

type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
/** Where something to eat is, or null when it is not there any more. */
type Finds = (id: number) => Spot | null;

/** Seconds of the world before the end: when somebody new is shown how to cut, and when all is quiet but for what saves the jelly. Nothing else begins that could not be read for so long before that, or, when time can go slowly for it, for so short. */
const DANGER = { helps: 1.8, hushes: 1.5, reads: 1.8, hurries: 0.7 } as const;
/** Real seconds: for so long at most a text stands, for so long at least to count as read, and for so long it is quiet after a cut, when one looks at that. */
const TEXT = { stands: 4.5, read: 2.4, rests: 1.5 } as const;
/** In so many runs one is told the same, until the page is opened anew. */
const TELLS = 2;
/** A cut that gives up less than this hardly throws the jelly. After so many better ones somebody can cut. */
const GOOD = { gives: 0.22, many: 3 } as const;
/** Whoever has flown so many laps learns to cut late, which is with the tip so near to the rim in metres, and to give up no more than this. That is learned after so many such cuts in one run. */
const THRIFT = { laps: 10, early: 0.25, late: 0.12, gives: 0.28, many: 3 } as const;
/** Only a jelly of this size gets to where the rare things are, and a comet is not worth a word while it is farther out than this. */
const REACH = { mass: 0.5, comet: 6 } as const;
/** What has its time while nothing threatens, in this order, but first what was told less often. */
const CALM: readonly Lesson[] = ["hold", "eat", "thrift", "pearl", "comet"];

/**
 * The only one who speaks while a jelly flies: one thing at a time, when it is of use and there is time to read it, and at most one
 * in each throw. In the danger that is only what saves the jelly, and nothing for whoever knows it. `known` is what somebody can do.
 */
export class Teacher {
  /** What to say right now, if anything, and how many laps or pearls that is about. */
  says: Lesson | null = null;
  many = 1;
  /** Whether a line on the jelly shows where to cut, and whether time goes slowly, so that one can read and do it. */
  shows = false;
  slows = false;
  /** How to cut, if that was not done when the run ended, whether anything was eaten in it, and whether a red line was there to be seen. */
  missed: "cut" | "inner" | null = null;
  hasEaten = false;
  hasLimit = false;

  /** Whether a jelly flies around a hole, so that there is something to do. */
  private isOn = false;
  /** In how many runs something was told, what this run has told, and whether this throw has. */
  private readonly told = new Map<Lesson, number>();
  private readonly shown = new Set<Lesson>();
  private isTold = false;
  /** Real seconds for which the text stands there, and until there may be another. */
  private stood = 0;
  private rests = 0;
  /** What is new at this hole, and how many laps it takes to the next one. */
  private news: Lesson | null = null;
  private laps: number = TUNING.escape.laps;
  /** Good cuts in all runs. In this one all cuts, those that were late and small, and how the last one was. */
  private good = 0;
  private cuts = 0;
  private thrifty = 0;
  private isThin = false;
  private isEarly = false;
  private isWrong = false;
  /** How near the next hole has come, and the way out. What the jelly can spare. The most laps that somebody has flown. */
  private comes = 0;
  private near = 0;
  private spare = 1;
  private best = 0;
  private readonly guests = new Map<number, Of<"guest">["what"]>();

  constructor(readonly known: Set<Lesson>) {}

  /** `real` is how many seconds have gone by. */
  hear(events: readonly GameEvent[], flight: Flight | null, real: number, find: Finds = () => null): void {
    for (const event of events) this.learn(event);
    this.rests -= real;
    this.stood += real;
    const flies = this.isOn ? flight : null, saves = flies && this.saves(flies), next = saves ?? (flies && this.calm(flies, find)), { says } = this;
    if (next !== says) {
      // Nobody has read what stood there for a moment only.
      if (says && this.shown.has(says)) this.stood < TEXT.read ? this.shown.delete(says) : this.told.set(says, this.often(says) + 1);
      [this.says, this.stood] = [next, 0];
    }
    this.many = next === "hold" ? this.laps : this.meals(flight);
    this.shows = saves !== null && saves !== "limit" && saves !== "free";
    this.hasLimit ||= flies !== null && !this.shows && this.spare < SPARE.from && flies.left < SPARE.soon;
    // Whoever has never cut has all the time from the beginning on. And when the next hole has come one wants to know at once what that means.
    this.slows = flies !== null && (saves ? flies.left < DANGER.helps || (saves === "cut" && this.good === 0) : next === "grow" && flies.left < this.until + DANGER.reads);
  }

  private learn(event: GameEvent): void {
    switch (event.kind) {
      case "run":
        if (event.phase === "ready") this.begin(event.twist);
        else if (event.phase === "over") this.end(event.cause);
        return;
      case "tally":
        this.best = event.best;
        return;
      case "cut":
        return this.judge(event);
      case "past":
        this.isWrong ||= event.outer;
        return;
      case "guest":
        this.guests.set(event.id, event.what);
        return;
      case "ate": {
        const what = this.guests.get(event.id);
        this.guests.delete(event.id);
        this.hasEaten = true;
        this.known.add("eat");
        if (what) this.known.add(what);
        return;
      }
      case "dare":
        this.spare = event.spare ?? 1;
        return;
      case "escape":
        this.near = event.near;
        if (this.comes < 1 && (event.comes ?? 1) >= 1) {
          this.known.add("hold");
          this.isTold = false;
        }
        this.comes = event.comes ?? 1;
        return;
      case "escaped":
        this.known.add("free");
        this.guests.clear();
        this.isOn = false;
        return;
      case "arrived":
        [this.isOn, this.news, this.isTold, this.rests] = [true, event.change, false, 0];
        return;
    }
  }

  private begin(twist?: Twist): void {
    [this.cuts, this.thrifty, this.comes, this.near, this.spare, this.rests] = [0, 0, 0, 0, 1, 0];
    [this.isOn, this.isTold, this.isWrong, this.hasEaten, this.hasLimit, this.missed] = [true, false, false, false, false, null];
    this.shown.clear();
    this.guests.clear();
    this.laps = TUNING.escape.laps / (twist === "nearer" ? 2 : 1);
    this.news = twist === "nearer" ? "hold" : (twist ?? null);
  }

  private end(cause?: Cause): void {
    // Whoever has cut too deep although the line was there did not follow that.
    this.missed = this.isWrong ? "inner" : this.says === "cut" || (this.shows && cause === "deep") ? "cut" : null;
    this.isOn = false;
    // Nothing ends as many runs of those who have not got far as cuts that are too thin. So they see the line again, until the next good one.
    if (cause === "thin" && this.best < THRIFT.laps && this.known.delete("cut")) this.good = GOOD.many - 1;
  }

  private judge({ tail, mass, gap }: Of<"cut">): void {
    const isEnough = mass >= TUNING.least, wasSmall = 1 - (TUNING.least * (1 - tail)) / mass < SPARE.from, isSmall = tail <= THRIFT.gives;
    this.cuts++;
    this.rests = TEXT.rests;
    [this.isTold, this.isWrong, this.isThin, this.isEarly] = [false, false, tail < GOOD.gives, !isSmall && gap > THRIFT.early];
    if (!isEnough) return;
    if (!this.isThin && ++this.good >= GOOD.many) this.known.add("cut");
    if (wasSmall) this.known.add("limit");
    if (!this.isThin && isSmall && gap < THRIFT.late && ++this.thrifty >= THRIFT.many) this.known.add("thrift");
  }

  /** What saves the jelly now, or sets it free, unless somebody knows it. */
  private saves({ left }: Flight): Lesson | null {
    const { known, cuts } = this;
    if (this.isWrong) return "inner";
    if (this.near > 0 && this.rests <= 0 && !known.has("free")) return "free";
    if (!known.has("cut")) return left > DANGER.helps && this.good + cuts > 0 ? null : cuts === 0 ? "cut" : this.isThin ? "more" : "again";
    return left < SPARE.soon && this.isSmall ? "limit" : null;
  }

  /** What to say while there is time for it. */
  private calm(flight: Flight, find: Finds): Lesson | null {
    const { says, news } = this, fits = (lesson: Lesson) => this.fits(lesson, flight, find);
    if (flight.left < DANGER.hushes) return null;
    if (says && this.shown.has(says) && this.stood < TEXT.stands && fits(says)) return says;
    if (this.isTold || this.rests > 0 || flight.left < this.until + (fits("grow") && !this.shown.has("grow") ? DANGER.hurries : DANGER.reads)) return null;
    const can = CALM.filter((lesson) => fits(lesson) && this.isUntold(lesson)).sort((a, b) => this.often(a) - this.often(b));
    const next = fits("grow") ? "grow" : news && this.isUntold(news) ? news : can[0];
    if (!next) return null;
    this.isTold = true;
    this.shown.add(next);
    return next;
  }

  /** Seconds of the world before the end at which this is over, since something else has to be said or nothing at all. */
  private get until(): number {
    return !this.known.has("cut") ? DANGER.helps : this.isSmall ? SPARE.soon : DANGER.hushes;
  }

  /** Whether the jelly has a red line on it when it comes near, and somebody has yet to learn what that means. */
  private get isSmall(): boolean {
    return this.spare < SPARE.from && !this.known.has("limit");
  }

  private often(lesson: Lesson): number {
    return this.told.get(lesson) ?? 0;
  }

  private isUntold(lesson: Lesson): boolean {
    return !this.shown.has(lesson) && this.often(lesson) < TELLS;
  }

  /** Whether it is of use now. */
  private fits(lesson: Lesson, { mass }: Flight, find: Finds): boolean {
    const { known, cuts, news } = this;
    if (lesson === news) return true;
    if (lesson === "grow") return this.comes >= 1 && this.near === 0 && !known.has("free");
    if (cuts === 0 || known.has(lesson)) return false;
    if (lesson === "thrift") return this.best >= THRIFT.laps && this.isEarly;
    if (lesson === "hold" || lesson === "eat") return true;
    return known.has("eat") && mass > REACH.mass && [...this.guests].some(([id, what]) => {
      const at = what === lesson ? find(id) : null;
      return at !== null && (what === "pearl" || Math.hypot(at.x, at.y) < REACH.comet);
    });
  }

  /** Pearls that the jelly has to eat until it is large enough to get away. */
  private meals(flight: Flight | null): number {
    return Math.max(1, Math.ceil((TUNING.escape.from - (flight?.mass ?? 0)) / TUNING.sweets.mass));
  }
}
