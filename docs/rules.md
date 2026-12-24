# The rules

What one can do, why it is built so, and what players made of code say about it. The rules are in `src/rules`, pure and tested, and every number of them is in `tuning.ts`.

## A run
`rules.ts` is a small state machine: `off`, `flying`, `escaped`, `over`.

1. A jelly comes in. It sinks, the tide draws it out, and after some three seconds it has to be cut. One swipe makes one cut. Whoever leaves the finger on the glass can cut again after it has rested for a twentieth of a second.
2. **Your size is your life.** Every cut costs size. What is left has to be a fifth of a whole jelly, or that was the end. `dare.spare` tells how much a cut may give up right now.
3. **Sweets give it back** (`sky.ts`). Three large ones are within reach, never more than five in sight. They circle where a daring throw of the jelly as it is now gets to, and stay until they are eaten. Then the next one comes after a while, and that while gets longer. This is what makes it hard. At each hole it begins anew.
4. **Guests are worth two sweets**, and only a high throw gets them (`guests.ts`): a string of four white pearls 5 m out, and a comet that comes in from 9 m to 3 and goes back. One at a time, in turns. Nobody meets one before they can throw that high: the string waits for a run of eight laps, and the comet for the first escape.
5. **The next hole comes nearer.** After ten laps around this one it is near enough. A whole jelly that is then thrown 10 m out with two fifths left gets away. `escape` tells in every step how near all that is, and which part a cut has to give up.
6. It comes whole to the next hole, where one thing is new: hungrier, the other way round, one sweet fewer, faster, and then from the beginning. It adds up. Laps go on.
7. A run ends when the tip is caught (`late`), when too little is left (`small`) or when the jelly flies away with too little left (`far`). The end tells what really was the cause (`cause.ts`) and what was nearest (`nearest.ts`).

## Is there a choice?
**Yes.** Laps by code with a mouse. Of each way to play the best of several was taken, so that nobody can say it was only played badly. Real jelly 20 runs each, flat world 40.

| | Real jelly, average hand | Part | Flat world, average | Shaky | Steady |
|---|---|---|---|---|---|
| **Dares**: cuts 30 to 40% of the length when the tip is 0.2 to 0.35 m from the rim | 36.6 ± 4.2 | 1 | 28.8 ± 2.9 | 16.8 | 28.0 |
| Goes for the way out whenever it is open | 31.1 ± 5.5 | 0.85 | 26.7 ± 2.9 | 16.7 | 27.4 |
| Dares, and looks at the stretch instead | | | 25.6 ± 3.7 | 11.4 | 32.0 |
| Dares, and cuts again at the top, which makes the orbit round | | | 18.9 ± 2.3 | 14.0 | 21.1 |
| Once in every lap, without a look at the danger | 17.5 ± 2.7 | 0.48 | 8.7 ± 0.8 | 6.6 | 11.4 |
| Always early, as soon as there is a tail | 16.3 ± 2.6 | 0.45 | 10.8 ± 1.3 | 9.8 | 10.4 |
| Always the largest tail | | | 11.7 ± 1.7 | 7.3 | 13.3 |
| Always at the last moment | | | 7.9 ± 1.1 | 6.6 | 14.3 |
| **Circles blindly**, the best of eight ways | 11.2 ± 3.1 | 0.31 | 6.0 ± 0.8 | | |
| **By the clock**, without a look | 5.5 ± 1.5 | **0.15** | 5.9 ± 0.7 | 4.8 | 5.8 |
| Always the smallest tail | | | 3.0 ± 0.1 | 2.9 | 3.9 |
| Scribbles over it | 2.0 ± 0.3 | 0.05 | 2.7 ± 0.3 | | |

The spec allows a fixed rhythm two thirds. The empty places were not measured again on real jelly after the second round. Before it they were 0.94, 0.59, 0.26, 0.37 and 0.05, from top to bottom. Hands that aim at a sweet, by the usual height of their throws, got no farther on the flat world than those that only look at the danger.

A finger that circled without a look and was never lifted got 17 ± 6 laps while one stroke could cut again and again. Now it gets 2.7 ± 0.9.

![What daring is worth, and what giving up is worth](rules-curves.png)

Lines: flat world, 40 runs for each point. Rings: real jelly, 12 runs, from before the second round. The flat world is the harsher judge, because its throws spread more into extremes.

## The way out
Hands of code that go for it, on the real page, in sittings of eight runs, 48 runs each (± 5 to 7):

| | Leave the first hole | The second | The third | The fourth |
|---|---|---|---|---|
| Thumb, average | 52 of 100 | 12 | 4 | 0 |
| Thumb, good | 73 | 33 | 17 | 6 |
| Mouse, average | 85 | 56 | 40 | 19 |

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
- **A clock that was not set back.** The sweets of the second hole waited as if one had been there since the page was opened: 14 seconds instead of 2 after 200 seconds, and more with every run. So hardly anybody left it. Somebody with fresh eyes found it.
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

## The end
Half of the closing lines used to name the wrong remedy, since the rules only knew that the hole had the jelly or that too little was left. Now they follow the last cut and the swipes that cut nothing. On real jelly, with a thumb:

| Cause | What happened | Shaky hand, 24 runs | Average, 21 |
|---|---|---|---|
| `thin` | The last cut gave up less than a quarter, and the hole had it again within half a lap | 17 | 11 |
| `deep` | It left too little, and a smaller one would have done, or it threw the jelly away for good | 4 | 9 |
| `missed` | A swipe went past it or along it | 2 | 1 |
| `uncut` | Nobody swiped | 1 | |
| `late` | A swipe was on its way, or nothing could save it any more | | |
| `tiny` | No cut could have thrown it and left enough | | |

**What was nearest** is only told when it was near: a throw that did seven tenths of the way out, a best run that is five laps off at most, a jelly that was one bite too small while the way out was open. The highest throw is not among them, since it would reward giving up too much. `missing` tells how many laps there still were until the way out.

## Time
Time runs 1.4 times as fast as in the formulas. A throw below 4.5 m takes 2 to 3.5 seconds until the next cut. But one in three goes higher, and those took 9 to 16, with nothing to do. So from 2.8 m on time goes with the distance as the time of a lap does, at most 3.5 times as fast.

| Real jelly, with the slowness of the picture | Cuts in a minute | Seconds between two, shortest tenth, half and longest tenth |
|---|---|---|
| Average thumb, before | 8.9 | 2.1, 5.3, 14.4 |
| now | 11.6 | 1.8, 4.3, 10.0 |
| Good thumb, before | 9.1 | 2.3, 5.2, 14.4 |
| now | 11.0 | 2.4, 4.8, 10.5 |

**Nobody is surprised by it.** It fades between three and two seconds of the world before the end, so time is normal before one can see any danger. It never runs faster near the hole, nor for 0.8 seconds after a cut or a meal, when the world does not know yet how long the new jelly has. Before nine of ten cuts time had been normal for at least 1.3 seconds. Those who are in their first three runs have it as always.

## What is new, and when
| | |
|---|---|
| First run | The jelly comes in nearer, since the page runs at half speed for somebody new |
| After a run of eight laps | The string |
| After the first escape | The comet |
| Runs 1 to 4, then every other one | A jelly that was never there, until all thirteen are known. In between comes one that did not get far, whose best is easy to beat |

Runs in a row on the flat world, 100 players with an average thumb and 80 with a mouse: **the tenth run ends with something new in 73 and 61 of 100 cases, the twentieth in 60 and 59** (± 5).

**The run of a day** follows from its date alone: jelly, way round, sweets, guests and the next holes, whoever plays. The first go counts, and nobody loses anything by missing a day. **Each day has a twist**, never that of the day before:

| Flat world, 40 days each | Average thumb | Average mouse | Leave the first and second hole, mouse |
|---|---|---|---|
| no day | 13.7 ± 1.7 laps | 19.9 ± 2.2 | 22 and 7 of 40 |
| `nearer`: the next hole is near after five laps | 12.1 ± 1.5 | 24.8 ± 2.6 | 26 and 21 |
| `faster`: time by a fifth | 18.7 ± 2.2 | 22.7 ± 2.2 | 22 and 8 |
| `guests`: both kinds are there at once | 17.3 ± 1.8 | 26.7 ± 2.6 | 27 and 12 |
| `hungrier`: a stronger drain | 10.2 ± 0.9 | 16.5 ± 1.5 | 15 and 1 |
| `fewer`: two sweets | 15.0 ± 1.6 | 22.2 ± 2.7 | 18 and 10 |

## Records
Laps, holes, the highest throw, the latest cut in real seconds (without the slowness of the picture), and for each jelly its laps and holes. They are told when they fall, once in a run and not in the first. `tally` tells laps and holes with the best, which rises with them.

**They have to last.** `memory.ts` reads what any earlier version has written, and a test pins what the first public one writes. Nobody may ever change these fields or the name of a jelly. A later version can add fields: an older page that adds a run keeps what it does not know. A run is added to what is stored by then, not to what was there when the page was opened, so a second tab loses nothing. The browser keeps them for the address of the page. With another address they are gone.

## The lines of the spec
| | Wanted | Measured |
|---|---|---|
| First cut on the page, first run | 3 s | 2.9 and 3.0 |
| Later | 4 s | 2.3 to 3.6, 9 runs |
| Half of all runs last longer than | 45 to 120 s | On the real page: thumb 63 with an average and 74 with a good hand, **mouse 137** (48 runs each) |
| Tenth and twentieth run with something new | 50 and 33 of 100 | 73 and 60 with a thumb, 61 and 59 with a mouse |
| Script in a frame on the page | 4 ms, never over 16.7 | 0.9 and 1.2, worst 8.3 and 10.3 in runs of 42 and 50 s |
| Processor four times slower | never over 33 ms | 3.1 to 3.5. Worst 28.4 and 29.8 in two runs of 42 s, and one frame of 35.2 in 50 s while others kept the machine busy |

An average mouse plays 17 seconds longer than the spec wanted, since it can leave the second hole now.

**Before and after the second round**, the same hands on the real page of both versions, 48 runs each:

| | Laps | Second hole left behind | Cuts in a minute | One wait in ten is longer than |
|---|---|---|---|---|
| Thumb, average | 22.2 ± 1.7, now 25.6 ± 2.4 | 0 of 100, now 12 | 8.4, now 11.2 | 16.1 s, now 9.8 |
| Thumb, good | 26.8 ± 1.5, now 34.3 ± 3.3 | 6, now 33 | 9.4, now 11.4 | 13.3 s, now 9.2 |
| Mouse, average | 27.2 ± 1.4, now 46.9 ± 3.7 | 6, now 56 | 9.7, now 11.5 | 13.0 s, now 8.9 |
| A finger that circles blindly, 16 runs | 18.3 ± 4.5, now 1.7 ± 0.3 | 0 | | |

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
How shaky hands are: they are guesses, a thumb off by 13, 8 and 5 pixels and by 0.1, 0.06 and 0.035 seconds. Whether waiting feels like daring, and whether anybody sees by themselves that the next hole is coming. Whether the faster time feels like tempo or like fast-forward, above all with the music. And the page slows time down just before the end, which these hands do not have.
