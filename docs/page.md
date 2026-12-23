# The page

`src/page` is all that stands around the picture: the title, the numbers, the texts, the shelf, the settings and the picture to send. `src/main.ts` joins it with world, rules, picture and sound. Like all others it only listens to the contract.

## Where one is
A small state machine (`flow.ts`) knows it, and the style shows what belongs to that (`data-phase` on `#ui`).

| Phase | What a touch does | What one sees |
|---|---|---|
| `title` | Begins a run | The name in letters of jelly, the hole as its second O. A hand of code plays behind it (`demo.ts`), with rules of its own that remember nothing |
| `flying` | Cuts | The laps in the hole, the best above, one ring for each hole left behind |
| `escaped` | Nothing | Only the way to the next hole, for `TUNING.escape.leaves` seconds |
| `over` | Begins the next run, after a quarter of a second | The laps, two short lines, the shelf, the picture to send |

**The first touch** lets the hole tear the letters in, and the run is there in the same moment. **The pause** and the settings are one panel. It opens with the button in the corner, with Escape or P, and by itself for whoever leaves the page in a run. Then nothing goes on and the sound stops, and afterwards the world gets to its speed in 1.1 seconds, so that one finds the jelly first.

## Every text
Each says what to do next. All of them are in `words.ts`, but for those on buttons. With a mouse "Click" stands for "Tap" and "Drag" for "Swipe".

| Text | When |
|---|---|
| Tap to play | On the title |
| Swipe along the line | From the first launch until the first good cut in this browser. A light runs along that line on the jelly, and the world goes at half its speed |
| Cut nearer to the hole | After a cut on the wrong side, until the next good one |
| Throw it through the pearls | Once in a run for 5 seconds, when a cut has left less than 0.62 of a whole jelly, until somebody has eaten once |
| Fly 10 laps to escape | Once in a run for 5 seconds, when somebody knows how to eat, until the next hole has come once |
| Eat more to escape | Once in a run for 5 seconds, when the next hole has come and the jelly is too small to get there, until somebody has got away once |
| Wait for gold, then cut | The same when it is large enough. Never before the next hole has come, since until then there is no gold |
| Cut sooner here · Follow it the other way · Take every pearl · Be quicker here | For 3.6 seconds at a new hole that is hungrier, goes the other way round, has fewer pearls, is faster |
| Catch the comet · Eat the whole string | When there is one for the first time on this device, until it is eaten, but no longer than 6 seconds |
| Best 7 | Above a run, and golden from the lap on that beats it |
| Make today's run count · Beat 7 in today's run | The same in the run of the day: in the go that counts, and in any other |
| Play today's run | On the button for it, with the laps of the go that counted. From the fourth run on |

**At the end** there are at most three things: the laps in the hole, what was nearest, and what to do better.

| What was nearest | |
|---|---|
| Your best run yet | More laps than ever |
| 2 laps short of a new best · 2 laps short of your best kiwi | |
| 0.4 m short of your highest throw · 0.03 s off your closest cut | |
| 0.6 m short of an escape · One bite too small to escape | A cut that would have set it free if it had given up more, or less. The second one also when the jelly was one meal short of being large enough at all |

| What to do better | |
|---|---|
| Tap, and swipe along the line | There was no cut, and never one before |
| Tap, and cut nearer to the hole | The last cut was on the wrong side |
| Tap, and cut in the gold | An escape was nearest, and a cut could have done it |
| Tap, and cut sooner · eat before you cut · cut off less | The hole got it, too little was left or it was never large enough to escape, it flew away with too little |

**Numbers** are no texts. They stand in the hole for 1.3 seconds in place of the laps, where they hide nothing: `0.08 s left` after a cut at the last moment, golden when none was ever closer, and `6.2 m high` for a new highest throw.

**On buttons:** Send it, then "Saved, paste the link" or "Saved, send the file" where the browser cannot share. Music, Effects, Mute, Less movement, Vibration (where there is any), and "Go on" in a run or "Done" otherwise. On the picture that is sent: `0.16 s left when I cut`, `6.2 m high`, `16 laps and away from a black hole`, in the run of the day with its date. With it goes the address, and what to do: "Cut later than I did", "Throw it higher", "Get farther than I did". While the page loads and cannot: "A part of the game did not arrive. Tap to load it again." and "This browser cannot draw the game. Open it in a newer one that has WebGL 2."

## The shelf
All thirteen jellies. One that was never played is a shadow, one that was has the most laps with it, and one that has got away wears a golden ring. A tap plays that jelly. A touch anywhere else plays the next one that the rules deal. It is there on the title and at the end, once there was a run.

## The picture to send
`photo.ts` keeps one picture of each run: 0.95 seconds after an escape, else 0.07 after the closest cut, else at a new highest throw. It is copied from the canvas in the frame in which it was drawn, and only put together with its words when somebody sends it.

## What is kept
In the browser, under `cut-loose.`: `records` (by the rules), `knows` (which of the lessons are learned) and `settings`. Without a storage all of it lasts until the page is closed.

`sw.js` keeps the page for when there is no net. `vite.config.ts` writes into it what the build is made of. The page itself is always asked for anew, and whoever comes back to one that was open for long gets the new version when no run is on (`src/app/version.ts`).

## Pictures that the game draws itself
`node scripts/pictures.mjs` lets the game draw the jellies of the shelf, its name in one line and its icons. Call it when the look of the jelly or of the hole has changed.

## Look at it, and measure it
`node src/page/play.mjs` builds the page and lets a hand made of code play it, with real strokes. With `--film name` it goes frame by frame and lays pictures side by side, without it it tells what a frame costs, with the sound running into nothing. With `?driven` the page has no clock of its own, and a script calls `advance(seconds)` and `begin()`.
