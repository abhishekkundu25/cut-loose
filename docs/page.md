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

## Who speaks
While a jelly flies only `teacher.ts` does. It says one thing at a time, and at most one in each throw. Whoever saw the game for the first time died with "Eat the whole string" before their eyes, so these are its rules:

- **In the danger there is nothing to read but what saves the jelly**, and nothing at all for whoever knows it. From 1.5 seconds of the world before the end on all other texts are gone, which is a good second.
- **What saves the jelly has time.** The world goes at half its speed while somebody has to read and do that for the first time: the cut, the red line, the first gold.
- **Nothing begins that could not be read**, so 1.8 seconds have to be left before the next silence. And nothing is said in the 1.5 seconds after a cut, when one looks at that. What stood there for less than 2.4 seconds counts as unread and comes again.
- **Nothing is said for ever.** What was done is known for good (`knows`). What nobody does is told in two runs, and then not before the page is opened anew.

## Every text
Each says what to do next. All of them are in `words.ts`, but for those on buttons. With a mouse "Click" stands for "Tap" and "Drag" for "Swipe".

| Text | When |
|---|---|
| Tap to play | On the title |
| Swipe along the line | From the first launch until the first good cut, and at the first danger of the next runs, until there were three good ones in all. A light runs along that line on the jelly. It lies where a cut gives up a third, since a cut that gives up less than a fifth hardly throws the jelly, and those ended most runs of beginners |
| Cut again, along the line | The same at the next dangers of a run |
| Cut off more, along the line | The same after a cut that gave up too little |
| Cut nearer to the hole | After a cut on the wrong side, until the next good one, with the line |
| Fly 10 laps to escape | In the first calm moment after a cut, until the next hole has come once. With 5 at the start of a day's run on which that is enough |
| Next cut: throw it at the pearls | In the next one, until somebody has eaten once |
| Eat 2 more pearls to escape | As soon as the next hole has come and after every cut from then on, while the jelly is too small to get there, until somebody has got away once. The number is what is missing. In the moment when the hole comes time goes slowly for it if there is little left |
| Wait for gold, then cut | From when it is large enough until the cut, also in the danger, until somebody has got away once |
| Cut between the hole and the red line | When a small jelly comes down, see docs/picture.md, until that was done once |
| Next cut: wait longer, cut off less | To somebody who has flown ten laps, after a cut that gave up more than 28 of 100 with the tip still 0.25 m away, until three cuts in one run were late and small |
| Cut later to reach the white pearls · Throw high to catch the comet | While they are there, to somebody who can eat and whose jelly is large enough to get to them, and of the comet only when it comes near. Until one was eaten |
| Cut sooner here · Follow it the other way · Take every pearl · Be quicker here | At a new hole that is hungrier, goes the other way round, has fewer pearls, is faster. The first, third and fourth also at the start of the run of a day that is like that, and "Throw high for strings and comets" on the day of the guests |
| Best 43, 2 holes | Above a run. It rises with the laps, golden from the one on that beats it |
| Make today's run count · Beat 7 in today's run | The same in the run of the day: in the go that counts, and in any other |
| Play today's run · Beat 7 in today's run | On the button for it, before and after the go that counted, and below that what the day has of its own: a hungrier hole, fewer pearls, a faster hole, the way out is near, strings and comets. From the fourth run on |

**At the end** there are at most three things: the laps in the hole, what was nearest, and what to do better. The last one is the remedy for what really ended the run, as the rules tell it (`cause`).

| What was nearest | |
|---|---|
| Your first hole left behind · 3 holes left behind, more than ever | In gold. It comes before all others |
| Your best run yet | In gold |
| 2 laps short of the next hole | Up to five, and to somebody who has never got away from anywhere, since it is what all of it is for |
| 2 laps short of a new best · 2 laps short of your best kiwi | Up to five, when that is nearer |
| 0.6 m short of an escape · One bite too small to escape | A cut that would have set it free if it had given up more, or less. The second one also when the jelly was one meal short of being large enough at all. Neither before the way out was open |

| What to do better | What had happened |
|---|---|
| Tap, and swipe along the line | There was no cut, or one that was too deep, and the line stood there |
| Tap, and cut nearer to the hole | The last cut was on the wrong side |
| Tap, and cut in the gold | The last cut was nearly an escape |
| Tap, and cut when the sky turns red | The hole got it, and nobody had swiped |
| Tap, and swipe right across it | A swipe went past it, or did not go all the way through |
| Tap, and cut a little sooner | A swipe came when nothing could save it any more |
| Tap, and cut off a third · cut up to the red line | The last cut gave up too little to throw it: of a large jelly, or of a small one when a red line was to be seen in that run |
| Tap, and cut off only a third · cut inside the red line | The last cut left too little, in the same way |
| Tap, and wait longer, cut off less · throw it at the pearls | It had got so small that no cut could help any more. The second one when it had not eaten at all |

**Numbers** are no texts. In the hole stand the laps, and "of 10" below them for whoever has never got away. After a cut at the last moment `0.08 s to spare` takes their place for 1.3 seconds, golden when none was ever closer.

**On buttons:** Send it, then "Saved, paste the link" or "Saved, send the file" where the browser cannot share. Music, Effects, Mute, Less movement, Vibration (where there is any), and "Go on" in a run or "Done" otherwise. On the picture that is sent: `0.16 s left when I cut`, `6.2 m high`, `16 laps and away from a black hole`, in the run of the day with its date. With it goes the address, and what to do: "Cut later than I did", "Throw it higher", "Get farther than I did". While the page loads and cannot: "A part of the game did not arrive. Tap to load it again." and "This browser cannot draw the game. Open it in a newer one that has WebGL 2."

**Where they stand:** the text of a flight below on a tall picture, and at the left side of a wide one, since the jelly got behind it there in 0 to 3 of 100 frames and below in 10 to 18. It comes in from there, so that one sees it while one looks at the jelly. The two lines at the end above the jellies, and on a phone between the hole and the next one.

## The shelf
All thirteen jellies. One that was never played is a shadow, one that was has the most laps with it, and one that has got away wears a golden ring, and a small hole for each that it left behind in its best run. A tap plays that jelly. A touch anywhere else plays the next one that the rules deal. It is there on the title and at the end, once there was a run.

Nothing can be pressed before it is seen: 0.95 seconds after the end, since a thumb that wants to go on taps before that.

## The picture to send
`photo.ts` keeps one picture of each run: 0.95 seconds after an escape, else 0.07 after the closest cut, else at a new highest throw. It is copied from the canvas in the frame in which it was drawn, and only put together with its words when somebody sends it.

## What is kept
In the browser, under `cut-loose.`: `records` (by the rules), `knows` (which of the lessons are learned) and `settings`. Without a storage all of it lasts until the page is closed.

`sw.js` keeps the page for when there is no net. `vite.config.ts` writes into it what the build is made of. The page itself is always asked for anew, and whoever comes back to one that was open for long gets the new version when no run is on (`src/app/version.ts`).

Other games can live under the same address. Each has a folder, storage and files of its own name, and touches nothing else. Tried with two of them beside it in Chrome and WebKit: a new version was there when the page was opened once, the records stayed, and without a net all three still opened.

## Pictures that the game draws itself
`node scripts/pictures.mjs` lets the game draw the jellies of the shelf, its name in one line, its icons, and `public/preview.jpg`, which stands beside a link to it. Call it when the look of the jelly or of the hole has changed.

## Look at it, and measure it
`node src/page/play.mjs` builds the page and lets a hand made of code play it, with real strokes. With `--film name` it goes frame by frame and lays pictures side by side, without it it tells what a frame costs, with the sound running into nothing. With `?driven` the page has no clock of its own, and a script calls `advance(seconds)` and `begin()`.
