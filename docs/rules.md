# The rules

What one can do, why it is built so, and what players made of code say about it. The rules are in `src/rules`, pure and tested, and every number of them is in `tuning.ts`.

## A run
1. A jelly comes in, four to six seconds before the hole would have it. It sinks, and the tide draws it out.
2. **Your size is your life.** Every cut costs size. What is left has to be a fifth of a whole jelly, or that was the end.
3. **Sweets give it back.** Three large ones are within reach, never more than five in sight. They circle where a daring throw of the jelly as it is now gets to, and stay until they are eaten. Then the next one comes after a while, and that while gets longer. This is what makes a run hard.
4. Laps count. A run ends when the tip is caught (`late`), when too little is left (`small`) or when the jelly is flung away for good (`far`).

## Is there a choice?
**Yes.** Played by code on real jelly, 24 runs each, average hand, laps with their error and as a part of the best:

| | Laps | Part | |
|---|---|---|---|
| **Dares**: cuts 30% when the tip is 0.2 m from the rim | 32.7 ± 3.5 | 1 | |
| By the clock, every 2.7 s, without a look | 8.0 ± 0.7 | **0.25** | the spec allows two thirds |
| Once in every lap, without a look at the danger | 15.7 ± 1.9 | 0.48 | harder than what the spec asks |
| Always early, as soon as there is a tail | 18.1 ± 2.0 | 0.56 | clearly worse |

All ways to play on the flat world, 40 runs each, with an average, a shaky and a steady hand. Of each way the best of several was taken, so that nobody can say it was only played badly:

| | Average | Part | Shaky | Steady |
|---|---|---|---|---|
| **Dares**, looks at the gap | 24.7 ± 2.2 | 1 | 17.8 | 28.2 |
| Dares, looks at the stretch | 20.5 ± 2.0 | 0.83 | 9.3 | 29.4 |
| Dares, and cuts again at the top, which makes the orbit round | 18.1 ± 1.7 | 0.73 | 16.4 | 20.0 |
| Always early | 12.4 ± 1.1 | 0.50 | 7.9 | 10.1 |
| Always at the last moment | 7.3 ± 0.9 | 0.29 | 6.8 | 10.5 |
| Always the smallest tail | 3.7 ± 0.1 | 0.15 | 3.7 | 4.6 |
| Always the largest tail | 9.6 ± 1.1 | 0.39 | 7.3 | 11.7 |
| Early, and again at the top, so never in danger | 7.2 ± 0.4 | 0.29 | 7.5 | 7.3 |
| By the clock | 5.6 ± 0.4 | 0.23 | 5.1 | 6.1 |
| Once in every lap | 10.7 ± 0.9 | 0.43 | 7.7 | 13.4 |
| Scribbles over it | 3.9 ± 0.3 | 0.16 | | |

A sequence of times learned by heart, bettered step by step and cut with a perfect hand, got 8.2 laps where an average hand that looks got 29.6 (an earlier sky, flat world).

![What daring is worth, and what giving up is worth](rules-curves.png)

Lines: flat world, 40 runs for each point. Rings: real jelly, 12 runs. Both peak in the middle. On real jelly everybody gets about half as many laps again, because its throws spread less into extremes. So the flat world is the harsher judge.

## How it came to this
The judges feared a rhythm game, and they were right: with laps alone and nothing else, a hand that cut every 1.5 seconds got 11.2 laps and the best that looked 10.8. Four ways out were tried, alone and together, on some 150 sets of numbers:

| | What it did | |
|---|---|---|
| A drain that is thicker near the hole | Takes away that the smallest cut is best, but puts nothing in its place: early 1.0, clock 1.0 | kept, for the throw |
| Points for height | Pays for four giant throws out of the picture. Laps stay flat | dropped |
| A hole that grows | Early 0.84 to 1.06, clock 0.83 to 1.06 without food. With food it brings all hands to the same end | dropped |
| **Food far out** | The only one that makes a choice: early 0.6, clock 0.4 | taken |
| **Size as life** | Whoever wastes jelly is soon gone: early 0.5, clock 0.1. Alone it makes every run the same four cuts | taken |

- **Far orbits must not be safe.** With a drain that falls with the 5th power whoever got far out by any means stayed there: cutting by the clock earned 1.8 times as much as daring.
- **Eating makes round again.** If it only swelled, the jelly would get shorter with every cut and thicker towards the eye. After ten cuts perfect hands were thrown 1.3 m instead of 4.
- **Few large sweets instead of many small ones** (a wish of the player) made the choice better on real jelly, early 0.56 instead of 0.75, because small ones had sunk to where any throw got them.
- **Their distance goes with the size of the jelly.** On one fixed ring a third of a jelly never came back, whatever the hand. Now about half do.
- **Time that gains speed** as the heat of a run was tried and dropped: it only makes the late cut riskier, so the timid gain (early 0.9 to 1.1).

## The flat world
`flat.ts` is the contract without jelly: 61 points on springs, each with the pull at its own place. It sinks, stretches and throws like the real one within a tenth, and plays a second in a thousandth. `node scripts/rules-fit.mjs` brings it back to that when the jelly has changed.

## To tune it
- `flat.html` is the game without jelly, by hand: `?phone`, `?seed=7`, and `?bot=good&gap=0.1` to watch.
- `node src/rules/tune.ts 40 mouse` prints the table above, also with `thumb` and `--tuning '{"least":0.15}'`.
- `node scripts/rules-real.mjs 24 mouse --average --ways "dares,early"` does the same on real jelly.
- `node scripts/rules-curves.mjs` draws the picture. Call it until it says that all runs are there.

## What code cannot tell
How shaky hands are: they are guesses, a thumb off by 13, 8 and 5 pixels and by 0.1, 0.06 and 0.035 seconds. Whether waiting feels like daring. And the page slows time down just before the end, which these hands do not have.
