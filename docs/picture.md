# The picture

`src/render` draws jelly before deep space with a black hole, and `src/picture` turns what happens into light. Both only listen to the contract. What stands around the picture is in [page.md](page.md).

```ts
const { world, stage, started } = openWorld(canvas);        // src/world, makes the stage of src/render/stage.ts
const picture = createPicture(stage, world);                // src/picture, a Listener of the contract
const scale = stage.scaleAt(world.flight.at);               // the finger is on the picture, and the jelly can be farther away
world.stroke(phase, { x: x / scale, y: y / scale }), picture.stroke(phase, { x, y });
// In every frame:
const happened = world.step(real * picture.pace), { commands, events } = rules.step(real, happened, world.flight);
for (const command of commands) world.do(command);
sound.follow(world.flight, real), sound.hear([...happened, ...events], real);
picture.hear([...happened, ...events], real);               // also with an empty list, since it goes on by `real`
stage.render(real, gap);
```

`?flat` plays the world without jelly in the same picture (`src/picture/flat.ts`): each of its lumps is shown as a pebble around its points.

## What one sees is what counts
- **The view stands still.** No shake, no zoom, whatever happens. Only the sky behind the hole goes slowly to and fro, which shows how the hole bends it.
- **Nothing leaves the picture.** The nearest edge is 0.19 of the distance of the eye away from the hole (`REACH` in `stage.ts`), 3.4 m with an eye at 18 m, on an upright phone as on a wide screen. Up to 2.3 m from the hole, where one cuts, all is as large as it is. What flies farther out flies into the depth as well and gets smaller, so a throw to 6 m is still seen (`dome.ts`, and the same in `dome.glsl`). `stage.scaleAt(place)` tells how large something looks there and how far from the middle. So all that can be eaten is in the picture, also on a phone. Next to the jelly a pearl has its true distance from that (`NEAR` in `stage.ts`), or one would seem to touch what is still far away.
- **The rim is where it is drawn.** The last pass (`develop.frag.glsl`) has every pixel of the screen, whatever size the picture before it had, and lays the hole over everything. Measured in the finished picture in 360 directions, where the disc does not pass before it, the edge of the black is between 0.8 pixels inside and 0.4 outside of `hole.rim`, on both screens and at three steps of detail.
- **The finger is in the picture of the frame in which it moved**, and so is the straight cut that is going to be made (`world.aim`): bright where the blade has been, dotted to where it will come out. All of the line is red when that cut would be the end, because it leaves less than `TUNING.least` of a whole jelly or less than `LEAST_KEPT` on the far side of the hole.
- **One never has to look for the jelly.** It is the only thing with a pattern, a bright rim, a trail and light around it, and that light is the stronger the smaller it is. What there is to eat are pearls of light, the same ones in every run: no body, a third as wide as the smallest jelly that can still fly, with a dark hair around them, or they would be lost on the disc, and dimmer while the jelly does not get out to them. The stage shows whatever has a number below 0 like that. A player who cannot tell colours apart knows itself by all of these but the colour.
- **A guest is no plain pearl.** A comet is of ice and leaves a tail behind that the light of the hole blows outwards. The pearls of a string are white and shimmer. Neither is ever dim, since both are worth a higher throw.
- **One sees what a cut may cost.** A jelly that can spare no more than half of itself has a red line across it when it comes down (`SPARE`). A cut beyond that leaves too little to fly, and that is the end. The line stands by true shares of the drawn surface and as far ahead as the gate, and it never meets that, since only a large jelly gets away. Somebody new has a line to swipe along instead (`SHOWN`), where a cut gives up a third.
- **One sees what a throw will bring.** Its way is light as wide as the jelly that flows to the top, and what lies on it shines and sparkles. There is none when what is left is too small to be thrown. In 163 throws of real jelly 33 of 34 pearls that shone were eaten, and 15 more that had not shone, since the picture only promises what is sure.

## The hole
**The sky** is bent. At distance r from the hole one sees what lies at `r - bend² / r`, so inside of the ring with radius `bend` everything is on its other side and upside down (`sky.glsl`).

**The disc** is what light that goes around the hole shows of a flat disc of gas (`disc.glsl`). `paths.ts` works out once, for each distance at which light aims past the hole and each angle around it, how far away it then is. So one look into that table tells where a line of sight meets the disc, however that lies: on the near side, on the far side lifted over the hole, and below after half a turn. It leans back by 70 degrees, so its near side passes before the black, below the number of laps. The side that comes nearer is brighter and bluer, and it is always the one with which the jelly goes around. Its threads wind up as the inner ones go around faster, and two pictures of them take turns, so that they never get too fine.

**Each has a colour of its own**, one after the other: gold, ice, violet, crimson, emerald (`TINTS`), and the disc swings over when the next jelly goes the other way round.

**It wears what it eats.** Each meal (`mood.meals`) is wound up around the rim as a glowing thread (`wind` in `develop.frag.glsl`) and then goes through the disc as a plume of its colour for some 15 seconds, while the disc flares up.

## The jellies
There are thirteen (`flavours.ts`), and the rules deal them out so that all have been there before one comes again: `melon`, `kiwi`, `orange`, `dragon`, `rainbow`, `marble`, `galaxy`, `mint`, `lollipop`, `egg`, `soda`, `duo`, `strawberry`.

The eye always looks along the axis of a jelly. So what is inside of it is a picture of its slice, painted once for all of them by `slices.frag.glsl`: for each place how much there is of each of four dyes, which say what light meets there. It lies in the jelly at rest, and so it is drawn out, bent and cut with it, and where somebody has cut there is no rind. Bubbles and flakes of gold are in cells of a grid in the jelly. A new one needs a slice with a number of its own in both files, four dyes, the colours of its drops and that of its light.

Its faces are drawn first (the nearest, and the one by which a line of sight leaves it again), then a ray is bent into it, goes through the slice in three steps, finds the back face and goes out into the sky and a room of lights that nobody sees. The rim is a lamp, too: close to it the tip gets red and then gold. A jelly glows as it is drawn out, and trembles in the last second.

**Shapes were tried and left out.** With the settings of `src/world`, 30 same flights each, what a throw promises and what is flown differ by 0.06 m in the middle for the ball, 0.16 m for a bear, 0.30 m for a heart and 1.09 m for a duck. An arm reaches the hole much sooner, so the first cut comes after 1.7 to 2.0 seconds instead of 4.1. And the first meal melts any shape into a ball.

## The places
Every four laps (`TRAVELS`), and at each new hole, one gets to another sky: the river of stars in which every run begins, an aurora, a giant with rings, a great spiral, two stars of which one eats the other, the shell of a burst star, a city of old stars. `places.frag.glsl` paints them, with what is worth seeing where nothing flies: in a corner of a wide picture, above or below in a tall one. Each is painted once, the next one strip by strip long before anybody gets there (`places.ts`), and spreads out from the hole with the wave of that lap.

## Moments
Everything that answers to an event is in `src/picture/index.ts`, and its numbers are in `feel.ts`. Drops and sparks fly on orbits of their own (`drops.ts`), with the pull and the gas of the hole, so they wind into it or trail behind a throw by themselves.

- **A cut**: the world stands nearly still for three frames, and for eight when less than a third of a second was left. In real time both ends spring back from the blade meanwhile, the wound shines in the colour of the jelly, and its light runs through it (`stage.wound`). Sparks are drawn out along their way from the jelly, since the eye goes along with that. A wave goes through space. Light flows ahead to the top of the throw: it follows a point that is pulled like the jelly and sets off just so much slower that it turns at the `high` which the world tells (`way.ts`). In 108 throws of real jelly it flew within 0.08 m of them in the middle.
- **The tail** loses its light, and the hole draws it out into a strand that leans the way all goes around (`tear` in `faces.vert.glsl`).
- **A great throw** (from 3.1 m on, and as great as can be at 6) has a longer and brighter trail in the colours of the jelly, more sparks, stars that are drawn out, and at its top the world goes at half its speed and the jelly lights up. A small one has next to nothing of that.
- **A meal** bursts, its gold runs through the jelly from where it has bitten, and that swells (`stage.bite`), on top of the melting in `src/world/melt.ts`.
- **A lap**: a ring in the hole fills as the jelly goes around, and flashes when it is full. A new best of any kind crowns the hole: the ring turns gold, and the rim throws out golden light that goes around once more and falls back.
- **The last second**: all but the jelly loses its colour and gets dark from the edges, the disc beats, and the world goes at 0.62 of its speed at the very end.
- **The end** has three pictures. One that is caught is drawn into a strand, is wound up around the rim, and after 0.6 seconds comes the flash. What was cut too small bursts into drops, and so does the part that was cut off, or it would look as if the jelly still flew. For the world it does, and gets a new body when it meets a pearl, but the stage lets nothing in before the next jelly is welcomed. What is flung away is a last star at the edge.

Somebody who has asked for less movement gets no drift, no waves, no trembling and no stars that rush by (`picture.still`).

## The next hole
From the first run on it stands small and far off in every sky (`farFrom` in `places.ts`), so that one sees that there is somewhere to go. It is drawn by the same code as the hole itself.

- **It comes nearer** with `escape.comes`, which goes from 0 to 1 in ten laps: it grows from 2 to 8 pixels on a phone and moves in from the edge. Around it stands one mark for each of those laps, and those that are done shine. So one sees from the first lap on that something is coming, and how far off it is. It stays in one place through all skies, so that one sees that it is the same. When the last mark is lit, they become one ring, a golden wave goes out from it, and space shakes.
- **It calls.** While a cut can set the jelly free it blazes in gold, and a gate stands across the jelly (`zone.frag.glsl`): a golden band with a ring at each end. The full ring is the one to begin at, since the jelly flies towards that. Before it is open, a pale dotted line shows where that will be, so that a thumb can be there in time.

**What is shown as gold gets away.** The band lies between the least and the most that such a cut may give up. Three things make that true:

1. Where a share of the jelly lies is measured on its surface as it is drawn in that frame (`shares.ts`). A cut there gives up what was asked for to 0.007 of the jelly. An egg, for which it was taken before, was off by up to 0.05.
2. The gate stands where the jelly will be 0.055 seconds later, when a finger gets there. Drawn where the jelly is right now, a swipe along it met that half a metre on, and gave up a tenth more than it said, which was too much.
3. The line of the finger turns gold by the same measure, along `world.aim`, and snaps thicker when it does.

115 swipes on the page itself with real strokes of 15 to 30 m/s along the middle of the band, begun at any moment while it was there: from the full ring on 52 of 52 got away, the other way 55 of 63, and those that did not were all slower than 20 m/s. All 68 cuts before which the line was golden got away. The band is 0 pixels wide on a phone when it opens, 6 to 7 halfway through and some 20 at the end, so the longer one dares, the easier it is to hit. For a thumb: of swipes that were up to 3 pixels beside the middle 46 of 52 got away from the full ring on, up to 6 pixels 32, up to 9 pixels 27.
- **The way there** (`passage.ts`) takes as long as the rules leave for it, 3.4 seconds. The world stands still for a fifth of a second, longer than for any other cut. The old hole falls back behind the jelly, stars rush out of the new one, and the trail streams away from there. Then there is a second in which nothing happens but the jelly from close by. Then the next hole comes up, spreads its own sky, and takes the jelly in. The jelly is real all the time. Only its place in the picture is not that of the world (`mood.carried`).

## The name of the game
Seven letters around the hole, which is the second O (`title.frag.glsl`). A stroke of a letter is a jelly that was drawn out: its middle is the middle of a slice, and its edge the rind, so each shows what its jelly is made of, in the light of the same room. When the hole takes them in, each place of the picture shows what was farther out a moment before, which draws them out into threads by itself.

## Slow machines
`DETAILS` in `stage.ts` has five steps, and all they take away is the size of the picture in which jelly and sky are drawn. Rim, blade, pearls, drops, dots and texts always have every pixel. `src/app/governor.ts` goes down after 0.6 seconds of late frames.

## What it costs
Milliseconds of script in a frame with world, rules, picture, page and sound, played by itself for 20 seconds in a plain build after two seconds of the title, paced at 60 in a second, on an M6 on which others were computing as well. The worst frame is always that of a cut, and two thirds of it are the world, which cuts the jelly and flies ahead to know how high the throw goes.

| | Runs | Mean | 95% | Worst |
|---|---|---|---|---|
| 1280 x 800, double | 4 | 0.8 to 1.2 | 1.8 to 2.6 | 6.4 to 10.3 |
| 390 x 844, triple | 4 | 0.9 to 1.1 | 2.4 to 4.3 | 6.6 to 12.6 |
| 390 x 844, triple, processor four times slower | 6 | 2.7 to 3.1 | 6.8 to 7.3 | 18.7 to 27.2 |
| 1280 x 800, double, processor four times slower | 1 | 2.8 | 7.1 | 19.5 |

No frame came late in any of these. On the slow processor a cut can take longer than one frame, and it is the frame in which the world stands still anyway. Whoever plays before the hand on the title has made its first cut gets the first one uncompiled, which took 30 to 37 ms there. The frame in which a jelly gets away took 16 to 20, and the one with the next hole 6 to 7.

The GPU needs 2.7 ms for a picture of 2560 x 1600 in a run, 3.5 with the name of the game, and 2.5 on the way to the next hole. The page is open after 0.2 to 0.4 seconds, or 0.8 to 0.9 on the slow processor, once its files are there (0.4 MB).

How to look at it and measure it is in [page.md](page.md).
