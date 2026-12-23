# The picture and the page

`src/render` draws jelly before deep space with a black hole, `src/picture` turns what happens into light, `src/page` has the texts and the fingers, and `src/main.ts` joins them with world and rules. All of them only listen to the contract.

```ts
const { world, stage, started } = openWorld(canvas);        // src/world, makes the stage of src/render/stage.ts
const picture = createPicture(stage, world);                // src/picture, a Listener of the contract
world.stroke(phase, at), picture.stroke(phase, at);         // the finger, at once
// In every frame:
const happened = world.step(real * picture.pace), { commands, events } = rules.step(real, happened, world.flight);
for (const command of commands) world.do(command);
picture.hear([...happened, ...events], real);               // also with an empty list, since it goes on by `real`
stage.render(real, gap);
```

`?flat` plays the world without jelly in the same picture (`src/picture/flat.ts`): each of its lumps is shown as a pebble around its points. With `?driven` the page has no clock of its own, and a script calls `advance(seconds)`.

## What one sees is what counts
- **The view stands still.** Whatever flies is in the plane of the blade, and nothing moves that plane: no shake, no zoom. Only the sky behind the hole goes by, by 5 pixels in a second, which shows how the hole bends it.
- **One flight fits every screen.** The nearest edge of the picture is always a quarter of the distance of the eye away from the hole (`REACH` in `stage.ts`), 4.5 m with an eye at 18 m, on an upright phone as on a wide screen. A late cut that gives up 40% throws farther than that for a second or two. Then a drop in the colour of the jelly goes along the edge and points to it (`src/page/mark.ts`), smaller the farther out it is.
- **The rim is where it is drawn.** The last pass (`develop.frag.glsl`) has every pixel of the screen, whatever size the picture before it had. It lays the hole over everything, so what has gone in is gone. Measured in the finished picture in 360 directions, the edge of the black is between 0.8 pixels inside and 0.5 outside of `hole.rim`, on both screens and at all steps of detail.
- **The finger is in the picture of the frame in which it moved**, and so is the straight cut that is going to be made (`world.aim`): bright where the blade has been, dotted to where it will come out and a little beyond, so that it shows on both sides of a thumb.

## The hole bends the sky
`sky.glsl` works out for every pixel where the light in it comes from. At distance r from the hole one sees what lies at `r - bend² / r`, so inside of the ring with radius `bend` everything is on its other side and upside down, and a star right behind the hole becomes that ring. Stars are points of about a pixel that the hole draws out to faint bows, and a river of dust behind them shows the same on a large scale. A cut sends a wave through space that moves the stars for a moment.

Around the hole winds a thin gas, thicker near it and in the same direction as the jelly (`gasAt`). It is why the jelly slows down and sinks (`drain` and `thins` of the hole). It lies behind everything that flies, so it never hides the tip.

## The jelly
Its faces are drawn first (the nearest, and the one by which a line of sight leaves it again), then a ray is bent into it, finds the back face and goes out into the sky and a room of lights that nobody sees. The colours are those of `flavours.ts`. The rim is a lamp, too: it shines on the side that is turned to it, and close to it the tip of the jelly gets red and then gold, by which one reads how near the end is. A few bubbles turn and stretch with the jelly. A piece that is added with `isLost` loses its light in 0.45 seconds.

## Moments
Everything that answers to an event is in `src/picture/index.ts`, and its numbers are in `feel.ts`.

- **A cut**: the line flashes, sparks fly on from where the blade comes out, the fresh faces glow, a wave goes through the stars, and the world stands nearly still for three frames (`pace`), then the jelly springs apart by itself. In the same moment dots run ahead to the top of the throw. They follow a point that is pulled by the hole and loses speed to the gas around it, and that sets off just so much slower than the jelly that it turns at the `high` which the world tells with the cut (`way.ts`). The hole pulls harder on a jelly that is drawn out than on a point, so the plain formula would promise up to twice as much as is flown. In 108 throws of real jelly it then flew within 0.08 m of the dots in the middle, 0.13 m in 80 of 100 and 0.4 m in 95. What is left is mostly at the top of low throws, where the jelly turns a little later than the last dot says. A throw that does not come out of it has no dots.
- **The tail** loses its colour and has only the light of the rim, so it falls like an ember. When the hole has it, the rim flares up, more the larger the tail was, and a ring runs out.
- **The flight** has a wake, which is stronger while it goes up, so that the eyes can follow it. A small ring marks the top.
- **The end**: the jelly goes in like a noodle, the rim flares, the hole bends more for a moment, and it gets dark behind the text.

## The page
The laps stand in the black of the hole, where nothing else is ever seen and where one looks anyway. The best stands above. A faint line from the hole to where the jelly was launched shows where a lap ends, and lights up when it is crossed.

There are three pieces of advice (`words.ts`), and each says what to do next. After a run it is the one that would have made it longer, and "Tap to go again" stands behind it (mouse: "Click").

| Text | When |
|---|---|
| Swipe off the side next to the hole (mouse: Press and drag to cut off ...) | Until the first good cut in this browser, after a cut on the wrong side, and after a run without any cut |
| Cut before the tip touches the hole | After a run that ended with enough jelly left |
| Cut off less each time | After a run that ended with less than 30% of a whole jelly |

While somebody has to learn how to cut, a light runs along a line on the jelly that would be a good one, so that nobody has to read, and the world goes at half its speed (`SLOWLY`). The first good cut sets it free. After the end a touch anywhere starts the next run at once. Only in the first quarter of a second it does nothing, because the hand that has just cut may still be moving.

Before the page opens it makes three cuts that nobody sees, because the first ones take many times as long as any other.

## Slow machines
`DETAILS` in `stage.ts` has five steps, and all they take away is the size of the picture in which jelly and sky are drawn. Rim, blade, dots and texts always have every pixel. `src/app/governor.ts` goes down after 0.6 seconds of late frames.

## What it costs
Milliseconds of script in a frame with world, rules, picture and page, played by itself for 20 seconds in a plain build, paced at 60 in a second, on an M6 on which others were computing as well. The worst frame is always that of a cut, and most of it is the world that flies ahead to know how high the throw goes.

| | Runs | Mean | 95% | Worst |
|---|---|---|---|---|
| 1280 x 800, double | 8 | 0.5 to 0.8 | 1.2 to 2.5 | 6.8 to 8.0, and 20.8 in one run |
| 390 x 844, triple | 4 | 0.4 to 0.7 | 1.2 to 1.8 | 4.9 to 5.5 |
| 390 x 844, triple, processor four times slower | 2 | 1.8 and 1.9 | 5.0 and 5.4 | 21.1 |

One frame came late in all of these, on the slow processor. The GPU needs 2 ms for a picture of 2560 x 1600 at its full clock, and 5 when it rests between two frames. The page is open after 0.1 seconds, or 0.33 on the slow processor, once its files are there (245 kB).

## Look at it, and measure it
`node src/page/play.mjs` builds the page and lets a hand made of code play it, with real strokes. With `--film name` it goes frame by frame and lays pictures side by side, without it it tells what a frame costs. The options are at its top.
