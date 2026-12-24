# The world

`src/world` lets real jelly fly around the hole: orbit, tide, cut, throw, food and the end. `JellyWorld` implements `World` of `src/contract.ts` on the engine of `src/arena` and `src/geometry`. Every number that one feels is in `feel.ts`.

```ts
const { world, stage, started } = openWorld(canvas); // a stage with a world on it, fitted to the window
await started;
world.stroke(phase, at);                             // the caller has the fingers
const events = world.step(dt);                       // and the clock
stage.render(dt, gap);
world.aim;                                           // the straight cut that the blade is about to make, or null
```

Without a page: `new JellyWorld(scene)` takes anything with `addBody`, `updateBody` and `removeBody` of the stage. `tests/world.test.ts` and all scripts below do that.

## Is the throw worth a game?

**Yes**, and nothing had to be added. The lines are those of [the spec](specs/1-throw.md). What their words mean was written down before the first run: *seen* is when the jelly is 1.3 times as long as at rest, *late* is 0.1 s before the tip is at the rim, *the same share* is 30%, and how far a throw *raises* is the farthest point that the middle of the jelly really reached, less its distance at the moment of the cut.

| Line | Wanted | Measured, middle of 8 launches (lowest to highest) | |
|---|---|---|---|
| Late against first seen, 30% given up | 2 | 2.34 (2.09 to 2.69) | pass |
| The late throw, of the picture's height | 25% | 26% (26.0 to 27.1) of 9 m | pass, with little to spare |
| 40% given up against 20%, late | 1.5 | 3.25 (3.05 to 3.33) | pass |
| the same when first seen | 1.5 | 2.45 (2.31 to 2.70) | pass |
| Script in a frame, mean, 1280x800 and 390x844 | 4 ms | 0.8 to 1.0 ms, 4 runs at each size | pass |
| Frames with more script than 16.7 ms in 20 s | 0 | 0 in each of these 8 runs, worst 4.1 to 7.5 ms | pass |

What limits them: the first line falls with a jelly that is firmer or a rim that is larger, the second with more drain and a smaller jelly. The picture was 9 m high when the line was written. On an upright phone it is as wide as that and twice as high, so there 26% is a share of the width.

The frames are those of the world with 22 small jellies to eat and the plain stage, on a build, on an M6. A cut takes 3 ms in its frame and a meal 1.6, 4 to 7 at worst. When other work kept the machine busy everything took twice as long, and before the last improvements one frame of such a run reached 16.8 ms. A processor that is four times slower was not measured.

## How far a throw goes

Metres by which a cut raises the middle of the jelly, against the moment and the share given up: the middle of 8 launches from 2.65 to 3.18 m, the lowest and the highest, and behind the stroke the formula of the spec for a cut that moves the middle as far. `node scripts/world-throws.mjs` makes the table again.

| Seconds before the tip is at the rim | Distance | Stretch | 10% | 20% | 30% | 40% | 50% |
|---|---|---|---|---|---|---|---|
| 2.2, first seen | 2.36 | 1.30 | 0.23 (0.12 to 0.28) / 0.34 | 0.62 (0.49 to 0.69) / 0.72 | 1.03 (0.88 to 1.12) / 1.16 | 1.49 (1.31 to 1.60) / 1.68 | 2.02 (1.82 to 2.18) / 2.32 |
| 1.0 | 2.17 | 1.45 | 0.23 (0.17 to 0.31) / 0.39 | 0.72 (0.66 to 0.86) / 0.86 | 1.27 (1.16 to 1.44) / 1.40 | 1.90 (1.75 to 2.13) / 2.09 | 2.66 (2.46 to 2.99) / 2.97 |
| 0.4 | 2.01 | 1.67 | 0.19 (0.14 to 0.25) / 0.46 | 0.98 (0.95 to 1.02) / 1.05 | 1.74 (1.70 to 1.80) / 1.79 | 2.68 (2.62 to 2.75) / 2.75 | 3.94 (3.85 to 4.10) / 4.18 |
| 0.2 | 1.92 | 1.82 | 0.05 (0.00 to 0.08) / 0.51 | 1.12 (1.10 to 1.14) / 1.19 | 2.11 (2.06 to 2.14) / 2.10 | 3.33 (3.28 to 3.39) / 3.40 | 5.14 (4.95 to 5.17) / 5.41 |
| 0.1 | 1.87 | 1.93 | falls in | 1.21 (1.16 to 1.24) / 1.31 | 2.37 (2.34 to 2.44) / 2.36 | 3.86 (3.80 to 3.98) / 3.91 | 6.21 (6.04 to 6.34) / 6.64 |
| 0 | 1.81 | 2.13 | falls in | 1.25 (1.18 to 1.29) / 1.49 | 2.71 (2.66 to 2.78) / 2.76 | 4.66 (4.52 to 4.76) / 4.85 | 7.91 (7.63 to 8.25) / 9.00 |

So *when* and *where* both count, and they belong together: **the later, the more has to go.** 10% saves early and no longer late, since what is left is still too long. And who is greedy flies out of the picture: a late 40% has its top at 5.7 m, half of the jelly at 8.

**Against the formula.** It is off by less than 5% where a third goes, but that is partly luck. For a late 30% it says 2.44 m, and:

- The part that is kept is faster than the formula thinks. The hole pulls harder on a long jelly than on a point in its middle, so it circles 3% faster. As a point with its real speed it would rise by 2.86 m.
- The pull at every point of it, while it springs back and turns, gives it a little more: 3.06 m.
- The drain takes 0.7 m of that on the way out: 2.35 m. It flew 2.30 m.

With 7 d alone, 0.20 m by which the middle moves would give 1.4 m. The rest is that d is not small against r.

**Nothing is added.** A cut changes momentum, turning around the hole and energy for each unit of mass by less than 1%, mostly by 0.3%, and turning always gets less by that and never more. The mass of both parts together grows by about 1%, because cells that are nearly empty count for at least a little (`tests/world.test.ts`). In 200 flights with rude hands the energy never grew from one frame to the next.

## What comes after a cut

The part that is kept turns on as fast as before on a slower orbit, so it tumbles, and in three dimensions: half a ball that turns around its middle axis flips over like a thrown racket. How it lies when it comes back is different each time. `node scripts/world-rounds.mjs --runs 90`, cuts of 15 to 35%, 0.1 to 0.5 s before the end, without food:

| | 10% | 25% | middle | 75% | 90% |
|---|---|---|---|---|---|
| Seconds until the tip is at the rim again, after the first cut | 3.4 | 3.8 | 4.3 | 5.3 | 8.2 |
| Laps until then | 1.0 | 1.1 | 1.2 | 1.2 | 1.9 |
| Seconds after the second cut | 2.8 | 3.8 | 5.0 | 6.9 | 10.2 |
| Laps | 0.9 | 1.0 | 1.2 | 1.8 | 2.1 |
| Seconds after the third cut | 2.5 | 3.9 | 4.7 | 8.4 | 12.5 |
| Laps | 0.9 | 1.2 | 1.4 | 2.0 | 2.4 |

One can see it coming: the height of the throw tells the seconds until the next tail well (rank correlation 0.92) and the laps less well (0.66), and the jelly is longer than 1.3 times for 0.7 s before it touches (0.4 to 1.9). **But most throws below 4.5 m come back once and are caught then**, after 1.0 to 1.2 laps. The time differs, the pattern does not. That is what the rules have to work against, and why they serve food.

## What was tried

First the plain experiment in Node, without a picture: it showed at once that a throw is strong, so no trick was ever needed. Then some 2000 settings were tried by chance and by changing the best ones, each from at least two launches, the last ones from five to eight on the final mesh. What each number does, one at a time around those of the game, middle of 4 launches:

| | Late 20% | 30% | 40% | Late / early, 30% | 40% / 20% | Top of 30% | of 40% | Seconds from seen to the end | Stretch when late |
|---|---|---|---|---|---|---|---|---|---|
| **as chosen** | 1.19 | 2.37 | 3.88 | 2.5 | 3.3 | 4.2 | 5.8 | 2.0 | 2.0 |
| radius 0.35 instead of 0.44 | 0.67 | 1.40 | 2.29 | 2.2 | 3.7 | 3.0 | 3.9 | 1.4 | 1.8 |
| radius 0.53 | 1.71 | 3.32 | 5.62 | 2.7 | 3.2 | 5.5 | 7.7 | 2.4 | 2.0 |
| half as firm | 1.54 | 3.34 | 5.85 | 3.3 | 3.6 | 5.5 | 8.0 | 4.9 | 2.4 |
| twice as firm | 0.80 | 1.53 | 2.42 | 1.5 | 3.3 | 3.2 | 4.1 | 0.9 | 1.6 |
| rim 0.57 instead of 0.8 | 1.17 | 2.72 | 4.68 | 2.8 | 4.0 | 4.5 | 6.5 | 2.1 | 2.1 |
| rim 1 | 1.09 | 1.99 | 3.15 | 2.1 | 2.9 | 3.9 | 5.1 | 1.9 | 1.8 |
| half the drain | 1.80 | 3.15 | 5.13 | 2.7 | 2.8 | 5.1 | 7.0 | 3.5 | 2.0 |
| twice the drain | 0.22 | 1.10 | 2.13 | 2.1 | 9.7 | 2.9 | 4.0 | 1.3 | 1.9 |
| the same drain everywhere | 0.98 | 1.89 | 2.92 | 3.5 | 3.3 | 3.7 | 4.8 | 0.9 | 1.9 |
| drain that falls with the 5th power | 1.36 | 2.60 | 4.20 | 2.2 | 3.2 | 4.5 | 6.1 | 2.8 | 1.9 |
| a tenth of the damping | 1.05 | 2.18 | 3.45 | 2.2 | 3.6 | 4.1 | 5.4 | 1.9 | 2.0 |
| five times the damping | 1.08 | 2.21 | 3.83 | 2.3 | 3.5 | 4.0 | 5.6 | 2.2 | 1.8 |
| an egg, 1.25 times as long as wide | 1.66 | 3.29 | 5.88 | 2.3 | 3.5 | 5.3 | 7.9 | 2.0 | 1.9 |
| twice as long from the start | 3.28 | 6.79 | 9.54 | 2.6 | 3.1 | 9.3 | 12.0 | 2.2 | 1.9 |
| a drop, its small end inside | 2.08 | 3.20 | 4.52 | 2.8 | 2.2 | 5.5 | 6.8 | 1.2 | 1.8 |

- **Size.** How far a throw goes, in units of the distance of the cut, follows from how large the jelly is for its orbit. So a larger jelly flies out of the picture and a smaller one is hard to see on a phone. 0.44 is about the largest whose late 30% stays within 4.5 m. For a late 40% to stay within that it could have 0.35, and then a late 30% raises by a sixth of the height.
- **Round** is best. A long one throws just as well while it is still safe, and one cannot read the danger from its length.
- **Drain.** With the same drain everywhere the shape of an orbit stays and only its size shrinks, the faster the longer a lap takes. A point thrown from 1.6 to 4 m then has 1.6 laps until its lowest point has sunk to 1.3, one thrown to 1.8 m has 3.8. So the drain falls with the distance (`Hole.thins`). With the 5th power a high throw earns 3 laps and a low one 1.2, but then an orbit that is round far out never sinks, and whoever makes a second cut at the top is safe for good. The 3rd power is between the two, and the players of the rules still have a choice with it.
- **Pace** is only the pull: with softness, damping and drain to match, everything runs alike, only faster. A lap takes 3.8 s at the launch and 2.6 s where the tide wins.

**The numbers are the jelly's and not those of the solver.** Steps of 1/480 and 1/960 s instead of 1/240 change the throws by 3% at most, cells of 0.175 instead of 0.2 by 4% late and 2% early, the bulk stiffness not at all. Cells of 0.3 are too coarse (12% less).

## How it works

- **`fly.ts`** gives every point of the jelly the pull at its own place, `pull / r²`, in every step of the solver, half of it before and half after. Nothing else moves it but the drain. That is done in TypeScript: it takes 0.005 ms in a step and the solver 0.04, so it was not worth moving into Rust. What is inside of the rim sinks to the middle and stays there, and hangs on to the rest.
- **The end.** When the tip touches the rim the hole has hold of it. For 0.15 real seconds a cut still counts, so that a swipe which is on its way is not lost. Then comes `swallowed`. A tail is told as `fed` when it touches the rim. One that the hole had hold of before the cut is not told again.
- **`scout.ts`** is the same jelly once more in the same solver, which flies four seconds ahead as if nobody cut any more. So `left` is right to the frame. After a cut it needs about 0.8 s to get that far ahead again, and says Infinity for what it has not seen yet. A simple body in its place was wrong by a factor of two for pieces, because whether one touches the rim or just gets by hangs on how it is bent.
- **`straight.ts`** is a simple body: a middle and one straight map from the shape at rest, 1.9 µs in a step. It flies to the top of a throw in the frame of the cut and tells `high` and `before`. In 412 cuts in a row it told 0 to 1% too much in the middle and 3 to 5% at the 95th of 100. When a throw does not get out of it, it tells the distance where the jelly is. Infinity means more than 12 s to the top.
- **The way out.** A hole can have an `edge`, beyond which another one pulls stronger. Whoever asks for `flight.free` gets the part that a cut has to give up right now to throw the rest that far. The simple body tries it with cuts across the jelly, close to the answer of the frame before, in 1.3 to 2 ms. Since it flies a little too far, it has to get 9% farther than the edge. In 21 checks between 0.23 s before the touch and 0.12 s after it, cuts that gave up what was told got to 9.6 to 10.7 m for an edge of 10, and one only to 8.1.
- **`blade.ts`** finds the straight cut from where the blade came into the jelly to where it went out, both seen from the jelly, which flies and turns. The cut is made in the frame, before the jelly moves on, and up to 0.035 s before the blade is out. One swipe makes one cut: after that it is spent until the finger is lifted or has rested for 0.05 s. A finger that circled the hole without a look used to shave off every tail. A finger slower than 1.2 m/s only strokes. `aim` is that cut before it is made. The finger goes straight on and the jelly turns and falls meanwhile, so both are followed until then. In 64 strokes of 15 to 30 m/s, both ways around, the cut gave up 0.5 of 100 more than the line said, in the middle, and 1.1 at the 90th.
- **Which part is whose.** The outer one is the player's, unless it would be less than a quarter. Then the far end was cut off, told as `past` with `outer`, and the inner part flies on.
- **Food** (`morsels.ts`) flies as points, by the same pull and drain. One that `stays` has no drain, so it circles until somebody eats it. What the jelly touches it takes in with its momentum and its turning around their common middle, but never beyond a whole one. Then it is a new round jelly, drawn out as the old one was. For 0.4 s one sees both run together like two drops (`melt.ts`).
- **Fast time.** A frame that is longer than 1/30 s of the world is done in pieces of that length, with all that happens in it.

## Does it ever break?

`node scripts/world-tough.mjs` lets rude hands cut 200 flights at any moment, anywhere, in any direction and to and fro, half of them with food, at 30 to 120 frames in a second, and looks at every cell in every frame: 230170 frames, 802 cuts, 186 on the wrong side, 416 meals. No cell outside of the rim was turned inside out, nothing lost its numbers or stood still. The volume was right within 0.4% without food and 4% right after a meal.

## What is weak

- The jelly has to be very soft for the tide to draw it out, a hundred times softer than one on a table. So it swings slowly, and there is no quick quiver of its own after a cut. The picture has to make up for it.
- It gets long and pointed, but never a thin thread: at the last moment it is twice as long as at rest. Softer jelly gives 2.4, and throws out of the picture.
- Beyond two seconds the flight of a small piece hangs on tiny things. `left` is right because the scout makes the same steps. On a screen with uneven frames it can move by a few hundredths of a second.
- Nothing touches anything but food: a tail flies through the jelly.

## Scripts

| | |
|---|---|
| `node scripts/world.mjs play.mjs --shots 10-90/5 --sheet name` | plays a script frame by frame in a headless browser and lays pictures side by side |
| `node scripts/world-throws.mjs` | the table of throws |
| `node scripts/world-rounds.mjs` | what comes after a cut |
| `node scripts/world-tough.mjs` | tries to break the jelly |
| `node scripts/world-load.mjs` | what a frame costs |

With `--feel other.ts` the second to fourth take the numbers of that file in place of `src/world/feel.ts`, so one can try some without a change for others. A script for the first exports a function of `half` that returns how many `frames` there are and what is done `at` each: `{ commands, strokes, dt }`. It gets the number of the frame and `world.flight`.
