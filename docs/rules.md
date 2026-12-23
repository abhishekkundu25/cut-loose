# The rules

What one can do, why it is built so, and what players made of code say about it. The rules are in `src/rules`, pure and tested, and every number of them is in `tuning.ts`.

## A run
`rules.ts` is a small state machine: `off`, `flying`, `escaped`, `over`.

1. A jelly comes in. It sinks, the tide draws it out, and after some three seconds it has to be cut.
2. **Your size is your life.** Every cut costs size. What is left has to be a fifth of a whole jelly, or that was the end.
3. **Sweets give it back** (`sky.ts`). Three large ones are within reach, never more than five in sight. They circle where a daring throw of the jelly as it is now gets to, and stay until they are eaten. Then the next one comes after a while, and that while gets longer. This is what makes it hard.
4. **Guests are worth two sweets**, and only a high throw gets them (`guests.ts`): a string of four white pearls 5 m out, and a comet that comes in from 9 m to 3 and goes back. One at a time, in turns.
5. **The next hole comes nearer.** After ten laps around this one it is near enough. A whole jelly that is then thrown 10 m out with two fifths left gets away. `escape` tells in every step how near all that is, and which part a cut has to give up.
6. It comes whole to the next hole, where one thing is new: hungrier, the other way round, one sweet fewer, faster, and then from the beginning. It adds up. Laps go on.
7. A run ends when the tip is caught (`late`), when too little is left (`small`) or when the jelly flies away with too little left (`far`). The end tells what was nearest (`nearest.ts`).

## Is there a choice?
**Yes.** Laps by code with a mouse. Of each way to play the best of several was taken, so that nobody can say it was only played badly. Real jelly 20 to 24 runs each, flat world 40.

| | Real jelly, average hand | Part | Flat world, average | Shaky | Steady |
|---|---|---|---|---|---|
| **Dares**: cuts 30 to 40% when the tip is 0.2 m from the rim | 40.5 ± 2.8 | 1 | 27.2 ± 2.2 | 16.0 | 30.3 |
| Dares, and looks at the stretch instead | 38.0 ± 5.3 | 0.94 | 23.0 ± 2.9 | 11.5 | 31.6 |
| Goes for the way out whenever it is open | 31.1 ± 2.8 | 0.77 | 21.9 ± 2.3 | 14.1 | 31.7 |
| Dares, and cuts again at the top, which makes the orbit round | 23.9 ± 3.4 | 0.59 | 18.3 ± 1.6 | 12.3 | 20.4 |
| Once in every lap, without a look at the danger | 18.0 ± 2.4 | 0.44 | 10.2 ± 1.2 | 7.4 | 8.9 |
| Always early, as soon as there is a tail | 15.5 ± 2.4 | 0.38 | 9.9 ± 1.1 | 8.9 | 10.6 |
| Always at the last moment | 14.9 ± 2.8 | 0.37 | 6.9 ± 1.0 | 5.8 | 11.7 |
| Always the largest tail | 10.5 ± 1.7 | 0.26 | 8.6 ± 0.9 | 6.8 | 12.4 |
| **By the clock**, without a look | 4.7 ± 0.3 | **0.12** | 4.2 ± 0.3 | 3.7 | 4.6 |
| Scribbles over it | 2.9 ± 0.7 | 0.07 | 2.8 ± 0.3 | 2.8 | 2.8 |
| Always the smallest tail | 1.9 ± 0.1 | 0.05 | 3.0 ± 0.1 | 2.8 | 3.9 |

The spec allows a fixed rhythm two thirds. An average thumb on real jelly gets 21.2 ± 2.1 laps when it dares (60 runs), 11.0 ± 1.7 when it is always early and 4.2 ± 0.5 by the clock (24 runs). Hands that aim at a sweet, by the usual height of their throws, got no farther on the flat world than those that only look at the danger.

![What daring is worth, and what giving up is worth](rules-curves.png)

Lines: flat world, 40 runs for each point. Rings: real jelly, 12 runs. The flat world is the harsher judge, because its throws spread more into extremes.

## The way out
Hands of code that go for it on real jelly, 40 runs each:

| | Get away | Twice | Three times |
|---|---|---|---|
| Thumb, average | 35 of 100, ± 8 | 8 | 0 |
| Thumb, good | 63 ± 8 | 20 | 0 |
| Mouse, average | 68 ± 8 | 23 | 5 |
| Mouse, good | 88 ± 5 | 55 | 20 |

**That is more than the spec wanted** (one of eight and one of two), for a reason. The page says "Wait for gold, then cut", so the gold has to be there for as long as somebody needs to see it and cut. How long it is there hangs on what has to be left. 24 approaches of a whole jelly each, with the slowness that the picture adds at the end:

| Has to be left | Gold in the shortest tenth, half and the longest tenth |
|---|---|
| 0.5 | 0.17, 0.23, 0.38 s |
| 0.45 | 0.28, 0.38, 0.70 s |
| **0.4** | 0.40, 0.48, 0.80 s |
| 0.35 | 0.50, 0.55, 0.90 s |

With 0.5 an average mouse got away in 25 of 100 runs and a good one in 53, but only because hands of code know beforehand when the gold will come. How often people will is not known. They have to see the gold first, but the page now shows it where the jelly will be when the finger gets there: of 115 strokes by a script along the middle of it, begun at any moment while it was there, 107 got away.

What was tried on the way there:
- **Open from the second cut on.** Four of five runs of an average mouse led out, and laps and holes were two different goals. Ten laps first gives a run a shape: hold on, then dare it.
- **Whole at the next hole, with the way open at once.** A good hand went through eight holes with one cut at each.
- **An edge that comes nearer with each lap**, from 24 m to 9. There was gold before anybody could hit it, and nearly half of all runs of an average thumb ended far out with too little left.
- **Beginning with 0.7 of a jelly.** It was lost after three cuts without a meal: half of all runs of an average thumb were over after 10 to 19 seconds. With 0.85 it is a minute.

The promise is kept: a cut that was said to get away does, also when the throw falls short by a little, or when it gave up 3 of 100 more than was said, since the jelly falls on while the blade is in it.

## Guests
Four were tried. Flat world, a good hand that dares, 80 runs each:

| | Laps | Eaten in so many runs | |
|---|---|---|---|
| None | 22.5 ± 1.5 | | |
| One white pearl on a round orbit | 23.5 ± 1.7 | 19 of 100 | dropped, too rare |
| Fourteen all around | 35.3 ± 2.0 | 83 | dropped: runs half as long again, and too much in the sky |
| **A string** behind each other | 24.9 ± 1.7 | 50 | taken |
| **A comet** | 24.5 ± 1.5 | 41 | taken |

On real jelly (24 runs) that hand gets 39.7 ± 4.2 laps without, 46.0 ± 4.3 with the string and 45.5 ± 4.7 with the comet, and has some of it in 79 of 100 runs. One that always cuts early gets a guest in 33 and 42. So they reward daring and leave the choice as it is.

## What is new, and when
| Run | |
|---|---|
| 1 | The jelly comes in nearer, since the page runs at half speed for somebody new. No guest |
| 2 | The string |
| 4 | The comet |
| 1 to 4, then every other one | A jelly that was never there, until all thirteen are known. In between comes one that did not get far, whose best is easy to beat |

**Records** are told when they fall, once in a run and not in the first: laps, holes, the highest throw, the latest cut in real seconds (without the slowness of the picture), the best with each jelly. `isHome` tells that a jelly got away for the first time.

Runs in a row on the flat world, 120 players with an average thumb and 100 with a mouse: **the tenth run ends with something new in 65 and 68 of 100 cases, the twentieth in 59 and 54** (± 5). When each jelly came once before any came again it was 34 and 51 for the tenth.

**The end** names what was nearest by how large a part of the way was done: a cut that nearly got away, a jelly one bite too small to try, the best runs, the highest throw, the latest cut. When less than half of the way was done it says nothing, in a quarter to a third of all runs.

**The run of a day** follows from its date alone: jelly, way round, sweets, guests and the next holes, whoever plays. The first go counts, and nobody loses anything by missing a day.

## The lines of the spec
| | Wanted | Measured |
|---|---|---|
| First cut on the page, first run | 3 s | 2.9 and 3.0 |
| Later | 4 s | 2.3 to 3.6, 9 runs |
| Half of all runs last longer than | 45 to 120 s | Real jelly: thumb 61 and 51 when it goes for the way out (60 runs), **mouse 127** and 110 (40) |
| Tenth and twentieth run with something new | 50 and 33 of 100 | 65 and 59 with a thumb, 68 and 54 with a mouse |
| Script in a frame on the page | 4 ms, never over 16.7 | 0.9 to 1.0, worst 14.0 in three runs of 45 to 58 s. Asking for the way out takes 1 ms more |
| Processor four times slower | never over 33 ms | 3.5, worst 31.2 in two runs of 45 s |

The one line that is missed is an average mouse that never goes for the way out, by seven seconds.

## How it came to the choice
The judges feared a rhythm game, and they were right: with laps alone a hand that cut every 1.5 seconds got 11.2 laps and the best that looked 10.8. Four ways out were tried on some 150 sets of numbers:

| | What it did | |
|---|---|---|
| A drain that is thicker near the hole | Takes away that the smallest cut is best, but puts nothing in its place | kept, for the throw |
| Points for height | Pays for four giant throws out of the picture. Laps stay flat | dropped |
| A hole that grows | With food it brings all hands to the same end | dropped |
| **Food far out** | The only one that makes a choice: early 0.6, clock 0.4 | taken |
| **Size as life** | Whoever wastes jelly is soon gone: early 0.5, clock 0.1 | taken |

- **Far orbits must not be safe.** With a drain that falls with the 5th power, cutting by the clock earned 1.8 times as much as daring.
- **Few large sweets instead of many small ones** (a wish of the player) made the choice better, because small ones had sunk to where any throw got them.
- **Their distance goes with the size of the jelly.** On one fixed ring a third of a jelly never came back. Now four of ten do on the flat world.
- **Time that gains speed** as the heat of a run only makes the late cut riskier, so the timid gain.

## The flat world
`flat.ts` is the contract without jelly: 61 points on springs, each with the pull at its own place. It sinks, stretches and throws like the real one within a tenth, and plays a second in a thousandth. `node scripts/rules-fit.mjs` brings it back to that when the jelly has changed.

## To tune it
- `flat.html` is the game without jelly, by hand: `?phone`, `?seed=7`, `?day`, and `?bot=good&gap=0.1` to watch.
- `node src/rules/tune.ts 40 mouse` prints the table above, also with `thumb` and `--tuning '{"least":0.15}'`.
- `node scripts/rules-real.mjs 24 mouse --average --ways "dares,early"` does the same on real jelly.
- `node scripts/rules-curves.mjs` draws the picture. Call it until it says that all runs are there.

## What code cannot tell
How shaky hands are: they are guesses, a thumb off by 13, 8 and 5 pixels and by 0.1, 0.06 and 0.035 seconds. Whether waiting feels like daring, and whether anybody sees by themselves that the next hole is coming. And the page slows time down just before the end, which these hands do not have.
