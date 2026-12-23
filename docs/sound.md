# Cut Loose sound

## The page

Import `createSound` from `src/sound/index.ts`. Make it once while loading, before waiting for the world. Opening a device during the first swipe can stall a frame. The context starts suspended while a worker makes the instruments. The optional seed chooses the grain of the sound and the order of the music.

Call `unlock()` on each press, including keyboard starts. The sound follows the **current** flight. After applying the commands, send both lists of events together, even on an empty frame.

```ts
sound.follow(world.flight, real);
sound.hear([...happened, ...told], real);
```

The audio clock runs in real seconds even in slow motion. On a browser that waits for a finger to lift, the opening cut can be submitted on the stopped clock. The speakers must wait for permission. Hidden tabs suspend the device and discard missed gestures.

Use `button()` for a tap and `button(false)` for a refusal. Call `pause()` when opening settings, including by keyboard, and `resume()` on close. This stops the crossing at the same instant as the picture. The device stays available for control previews. Use `setMusic(level)` and `setEffects(level)` from 0 to 1, `setMuted(boolean)` for both and `dispose()` on teardown.

## Where to cut

The first hole hums at 48 Hz. Its 144, 192 and 288 Hz harmonics suggest that pitch on a small speaker. Heat raises the rasp above it. A distant horn and a hollow struck tongue trade phrases over the same bass. Heat shortens their breaths. As dare rises, a double pulse comes forward.

Two strands rise from 144 Hz with stretch. The closer the tip gets to the rim and the less time remains, the faster they beat against each other. **A third strand, a fifth above them, comes in with half a second left.** Even a small remnant that hardly stretches gets that warning. The pitch keeps rising through the grace period at the rim. All three strands are effects, so turning the music down keeps the timing cues.

The cut drops the tension, snaps the string and leaves a low wobble. Three bright notes rise higher and come closer together as `close.seconds` tends to zero. Only the rules know how much real time remained. The gulp waits for `fed`. Height opens the stereo field and lifts the notes while the bass recedes. At `top` the breath holds for a third of a second. A wrong cut drops in pitch without opening out.

## Getting away

The ten marks around the far hole borrow the five strikes that answer the opening horn. They follow the ring clockwise, down the right and back up the left, a little louder on the return. Each whole mark of `escape.comes` takes the place of the ordinary lap sound. At one, a low pulse shakes the ring and a short wave of air spreads to both sides. This happens once per hole. A valid cut can still be some way off.

As escape comes within reach, a high, steady ninth rises over the moving strings. As soon as `escape.near` reaches one, a single tine strikes the same note. The call fades if the window closes. The effects slider controls this cue, so it remains when the music is off.

An escape takes the place of the ordinary throw. The picture and score share these times from the cut.

| Seconds | What happens |
| ---: | --- |
| 0 | One snap cuts off the old hole and its echoes. Ignore any events that trail behind it. |
| 0.20 | The ninth finally bends up to a major third, 864 to 960 Hz at the first hole. Six notes spread out with the stars. A new record for holes adds a high voice. |
| 1.55 | One faint harmonic stays beside the jelly. It is a little stronger the first time that jelly gets away. |
| 2.13 | Wind returns. A horn sounds over the rising bass of the next hole. |
| 3.40 | `arrived` brings a low pulse and a note for the new rule. The following launch keeps this new bass. |

The first three roots are 48, 42.2 and 38.5 Hz. The steps narrow so the bass stays above 30 Hz even in a very long run. Hunger sets the minimum rasp and pulse activity at each hole. The pitch of the stretch stays familiar across holes.

## Small things

One tine marks a lap and a small bead marks a gain. Bites within 0.88 seconds climb a scale. Even sweets caught on the same frame play at least 48 ms apart. A pearl leaves a glassy ring and a comet leaves a trail of air. `guest.id` links each arrival to its bite. The date chooses four notes for the daily run. They return more quietly on a replay.

Only the strongest record in a frame answers. A throw lost in space leaves a high harmonic. A cut that leaves too little jelly keeps its snap. A swallowed jelly thins to one thread, dives and goes silent. When there is a nearest goal, a phrase starts after the silence and falls just short of its last note. A quick restart cancels it.

## Silent checks

Run `timeout 120 npx vitest run src/sound` for the logic. The following commands build into `.builds/sound/` and use a guarded headless browser on port 5540. They render 48 kHz stereo WAV files with OfflineAudioContext and measure with FFmpeg. Nothing is played.

```sh
node src/sound/listen.mjs --plots ring ten
node src/sound/listen.mjs --plots escape missed journey
node src/sound/listen.mjs --plots early late lost again
node src/sound/listen.mjs --plots run music effects
node src/sound/listen.mjs --check cut rescue small
node src/sound/listen.mjs --pace journey stress
node src/sound/listen.mjs --pace ring ring
```

Without names the script renders all the takes, including individual cues. `--webkit` selects WebKit, `--native` uses buffer sources instead of the worklet, and `--seed=103` changes the sounds. The default seed is 34777. The plots show the first 1600 Hz. The WAVs retain the full bandwidth.

### The ten marks

- `ring` isolates all ten, one every 50 frames, with the wave at 8.33 s. Each strike lifted the level at least 11.6 dB over the preceding 120 ms, measured over the same duration.
- `ten` plays a minute of real jelly under the current rules with the good mouse player, game seed 1000, 60 frames per second and no camera slow motion. The ring closes at 27.52 s. The first window opens at 27.82 s. The player gets away at 31.53 s and arrives at 34.95 s.

Across sound seeds 103, 799 and 34777, `ten` measured −15.9 to −15.8 LUFS and −1.9 dBTP. The isolated tenth mark was 7.3 to 8.5 dB below the escape chord, comparing stereo RMS over 460 ms from the mark and from 220 ms after the cut. With the default seed Chrome, its native fallback and WebKit all measured −23.7 LUFS and −5.5 dBTP for `ring`, −15.8 LUFS and −1.9 dBTP for `ten`.

### Fixed comparisons

These takes use real jelly motion and scripted rule events at 60 frames per second. They keep the earlier 9 m edge and immediate eligibility so the mix can be compared across changes to the game.

- `escape` and `missed` start with the same full jelly. The call begins at 3.40 s. The window opens at 4.00 s. Both cuts land at 4.067 s with 83 ms to spare. One throw reaches 10.52 m, beyond the 9 m edge. The other reaches 6.24 m. The jelly falls back and is swallowed at 15.53 s.
- `journey` follows the successful cut with a second orbit, six more cuts, two guests and a line of sweets. The second orbit runs a little faster to fit a minute.
- `early` and `late` aim to give up 32% at a stretch of 1.3 and with 0.1 s on the forecast respectively. In `lost` there is no cut. In `again` the next launch comes 16 frames after the loss. `run` stays at the first hole for six cuts and 13 laps.

| Take | LUFS | dBTP |
| --- | ---: | ---: |
| Escape | −15.2 | −1.9 |
| Missed escape | −16.4 | −2.1 |
| Minute with one escape | −16.0 | −1.9 |
| Early | −16.1 | −2.3 |
| Late | −15.7 | −2.0 |
| No cut | −14.8 | −2.4 |
| Minute at the first hole | −16.3 | −2.0 |
| First hole music alone | −24.7 | −10.2 |
| First hole effects alone | −17.0 | −2.0 |

The table uses Chrome with a worklet and the default seed. WebKit and Chrome's native fallback matched the first three rows within 0.1 dB. With seeds 103, 799 and 34777 the minute with one escape measured −16.0 LUFS and −1.9 dBTP each time, to the nearest tenth.

In the two matched takes the chord after the hold is 10 dB louder than the missed throw. The mix then falls 24 dB. The table gives stereo RMS in dBFS.

| Seconds after cut | Escape | Missed |
| --- | ---: | ---: |
| 0.11–0.19 | −34.0 | −15.3 |
| 0.22–0.68 | −12.2 | −22.3 |
| 1.57–2.09 | −36.2 | −31.8 |
| 3.40–3.80 | −15.0 | −37.8 |

The isolated snap first crossed −60 dBFS 2.7 ms into its frame in `cut`, `rescue` and `small`. The 300 ms around the high point, starting 50 ms before it, measured −22.1 dBFS RMS early and −30.0 late. The no-cut take was digitally silent from 4.563 s on.

`--check` checks pause, both previews, resume and cancellation in both engines. `--pace` times the score, automation and worklet messages over 600 paced frames, then a stress take with ten cuts a second. The same built sampler runs separately against those messages in blocks of 128 samples on the test page, where a timer is available. Neither test measures hardware latency or the browser's native audio graph. Whether a person can time a cut with eyes shut still needs a listening test.

Two passes in Chrome at 60 Hz gave these times in ms per frame. Each range spans the means of the two passes. The worst column is the slowest frame in either pass.

| Take | Page mean | Page worst | Sampler mean | Sampler worst |
| --- | ---: | ---: | ---: | ---: |
| Isolated marks and wave | 0.013–0.014 | 0.540 | 0.024–0.026 | 1.665 |
| First ten seconds through arrival | 0.023–0.045 | 0.680 | 0.019–0.045 | 1.540 |
| Ten cuts a second | 0.023–0.040 | 0.300 | 0.064–0.149 | 1.000 |

The stress take deliberately stacks a rescue, a gulp, a score and a blade every 100 ms. It reached −8.2 LUFS and −1.8 dBTP. Use it for headroom and cost measurements only.
