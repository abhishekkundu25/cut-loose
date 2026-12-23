// Usage: node scripts/world-rounds.mjs [--runs 60] [--launch metres] [--feel other.ts]
// What comes after a cut: how long until the next tail, how long one sees it coming, and whether that is ever the same. A hand of
// code makes one to three cuts that give up 15 to 35%, 0.1 to 0.5 seconds before the end, and then nobody cuts any more. See
// docs/world.md.
import { FRAME, far, openLab, quantile, Shown, swipe, wayFor } from "./world-lab.mjs";

const args = process.argv.slice(2), option = (name, other) => +(args.includes(name) ? args[args.indexOf(name) + 1] : other), runs = option("--runs", 60);
const { JellyWorld, LAUNCH } = await openLab(), launch = option("--launch", LAUNCH);
let seed = 11;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (let i = 0; i < 5; i++) random();

const rounds = [];
for (let run = 0; run < runs; run++) {
  const scene = new Shown(), world = new JellyWorld(scene), many = 1 + (run % 3);
  world.do({ kind: "launch", distance: launch * (1 + 0.12 * random()), mass: 1, flavour: "lime", clockwise: random() < 0.5 });
  let cuts = 0, dare = 0.1 + 0.4 * random(), since = 0, lapsAt = 0, high = 0, seen = 0, throws = 0;
  while (world.flight && world.time < 90) {
    const { flight } = world, { left, gap, stretch, laps } = flight;
    if (stretch < 1.3) seen = world.time;
    if (gap === 0) {
      // Where a cut would have been too late.
      if (cuts > 0) rounds.push({ cuts, wait: world.time - since, laps: laps - lapsAt, warned: world.time - seen, high, r: far(flight.at), throws });
      break;
    }
    if (cuts < many && left < dare) {
      if (cuts > 0) rounds.push({ cuts, wait: world.time + left - since, laps: laps - lapsAt, warned: world.time + left - seen, high, r: far(flight.at), throws });
      const cut = swipe(world, wayFor(0.15 + 0.2 * random(), scene, flight)).find(({ kind }) => kind === "cut");
      if (!cut) break;
      cuts++;
      [since, lapsAt, high, seen, throws, dare] = [world.time, laps, cut.high, world.time, 0, 0.1 + 0.4 * random()];
      continue;
    }
    throws += world.step(FRAME).filter(({ kind }) => kind === "top").length;
  }
}
const f = (a, n = 1) => a.toFixed(n), spread = (list, n) => `${f(quantile(list, 0.1), n)} | ${f(quantile(list, 0.25), n)} | ${f(quantile(list, 0.5), n)} | ${f(quantile(list, 0.75), n)} | ${f(quantile(list, 0.9), n)}`;
console.log("| | 10% | 25% | middle | 75% | 90% |\n|---|---|---|---|---|---|");
for (const cuts of [1, 2, 3]) {
  const own = rounds.filter((round) => round.cuts === cuts);
  console.log(`| after cut ${cuts}: seconds until the tip is at the rim again (${own.length}) | ${spread(own.map(({ wait }) => wait), 1)} |`);
  console.log(`| laps until then | ${spread(own.map(({ laps }) => laps), 1)} |`);
  console.log(`| for so many seconds before that it is 1.3 times as long as at rest, or longer | ${spread(own.map(({ warned }) => warned), 1)} |`);
}
/** How well one of two tells the other: 0 not at all, 1 for sure, by their ranks. */
const linked = (a, b) => {
  const rank = (list) => { const sorted = [...list].sort((x, y) => x - y); return list.map((x) => sorted.indexOf(x)); }, x = rank(a), y = rank(b), m = (a.length - 1) / 2;
  let xy = 0, xx = 0, yy = 0;
  x.forEach((one, i) => ((xy += (one - m) * (y[i] - m)), (xx += (one - m) ** 2), (yy += (y[i] - m) ** 2)));
  return xy / Math.sqrt(xx * yy);
};
const known = rounds.filter(({ high }) => Number.isFinite(high));
console.log(`\nthe height of the throw tells the seconds until the next tail: ${f(linked(known.map(({ high }) => high), known.map(({ wait }) => wait)), 2)}, and the laps: ${f(linked(known.map(({ high }) => high), known.map(({ laps }) => laps)), 2)}`);
for (const [low, most] of [[0, 2.5], [2.5, 3], [3, 3.5], [3.5, 4.5], [4.5, 7], [7, 99]]) {
  const own = known.filter(({ high }) => high >= low && high < most);
  if (own.length > 2) console.log(`thrown to ${low} to ${most} m (${own.length}): ${f(quantile(own.map(({ wait }) => wait), 0.5))} s (${f(quantile(own.map(({ wait }) => wait), 0.1))} to ${f(quantile(own.map(({ wait }) => wait), 0.9))}), ${f(quantile(own.map(({ laps }) => laps), 0.5))} laps (${f(quantile(own.map(({ laps }) => laps), 0.1))} to ${f(quantile(own.map(({ laps }) => laps), 0.9))}), it has gone out and come back ${f(quantile(own.map(({ throws }) => throws), 0.5), 0)} times`);
}
process.exit(0);
