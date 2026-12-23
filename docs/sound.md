# Cut Loose sound

## The page

Import `createSound` from `src/sound/index.ts`. Make it once while loading, before waiting for the world. Opening a device during the first swipe can stall a frame. The context starts suspended while a worker makes the instruments. The optional seed chooses the grain of the sound and the order of the music.

Call `unlock()` on each press, including keyboard starts. The sound follows the **current** flight. After applying the commands, send both lists of events together, even on an empty frame.

```ts
sound.follow(world.flight, real);
sound.hear([...happened, ...told], real);
```

The audio clock runs in real seconds even in slow motion. On a browser that waits for a finger to lift, the opening cut can be submitted on the stopped clock. The speakers must wait for permission. Hidden tabs suspend the device and discard missed gestures.

Use `button()` for a tap and `button(false)` for a refusal. Pair `pause()` with `resume()`. The device stays available for control previews. Use `setMusic(level)` and `setEffects(level)` from 0 to 1, `setMuted(boolean)` for both and `dispose()` on teardown.

## Where to cut

The hole stays at 48 Hz. Its 144, 192 and 288 Hz harmonics suggest that pitch on a small speaker. Heat raises the rasp above it. A distant horn and a hollow struck tongue trade phrases over the same bass. Heat shortens their breaths. As dare rises, a double pulse comes forward.

Two strands rise from 144 Hz with stretch. The closer the tip gets to the rim and the less time remains, the faster they beat against each other. **A third strand, a fifth above them, comes in with half a second left.** Even a small remnant that hardly stretches gets that warning. The pitch keeps rising through the grace period at the rim. All three strands are effects, so turning the music down keeps the timing cues.

The cut drops the tension, snaps the string and leaves a low wobble. A cut within 0.18 seconds or 0.12 metres of the rim adds three bright notes. The gulp waits for `fed`. Height opens the stereo field and lifts the notes while the bass recedes. At `top` the breath holds for a third of a second. A wrong cut drops in pitch without opening out.

One tine marks a lap, a small bead marks a gain and two rising beads mark food. When records coincide the score takes precedence. A throw lost in space leaves a high harmonic. A swallowed jelly thins to one thread, dives and goes silent. Starting again can overlap the end of the dive.

## Silent checks

Run `timeout 120 npx vitest run src/sound` for the logic. The following commands build into `.builds/sound/` and use a guarded headless browser on port 5540. They render 48 kHz stereo WAV files with OfflineAudioContext and measure with FFmpeg. Nothing is played.

```sh
node src/sound/listen.mjs --plots early late lost again
node src/sound/listen.mjs --plots run music effects
node src/sound/listen.mjs --check cut rescue
node src/sound/listen.mjs --pace
```

Without names the script renders all the takes, including individual cues. `--webkit` selects WebKit, `--native` uses buffer sources instead of the worklet, and `--seed=103` changes the sounds. The default seed is 34777. The plots show the first 1600 Hz. The WAVs retain the full bandwidth.

The comparison uses the real jelly at 60 frames per second on a fixed orbit. Both swipes aim to give up 32%. The early one goes at 1.3 times the original length, the late one with 0.1 s left. The missed one is swallowed at 4.15 s. In `again` the next launch comes 16 frames later. The minute has six real cuts and 13 laps, with scripted heat, score, food and record events. Its last swallow comes at 59.3 s. These are repeatable sound tests, independent of the changing game rules.

| Take | LUFS | dBTP |
| --- | ---: | ---: |
| Early | −16.1 | −2.3 |
| Late | −15.5 | −2.0 |
| Missed | −14.8 | −2.4 |
| Minute | −16.2 | −2.0 |
| Music alone | −24.6 | −9.9 |
| Effects alone | −16.8 | −2.0 |

With seeds 103, 799 and 34777 the minute measured −16.0 to −16.2 LUFS and −2.0 dBTP in Chrome. WebKit and Chrome's native fallback matched the default minute to 0.1 dB. The isolated snap first crossed −60 dBFS 2.7 ms into its frame. The 300 ms around the high point, starting 50 ms before it, measured −22.1 dBFS RMS early and −30.0 late. The missed take was digitally silent from 4.563 s on.

`--check` checks pause, both previews, resume and cancellation in both engines. `--pace` times the score, automation and worklet messages over 600 paced frames, then a stress take with ten cuts a second. The same built sampler runs separately against those messages in blocks of 128 samples on the test page, where a timer is available. Neither test measures hardware latency or the browser's native audio graph. Whether a person can time a cut with eyes shut still needs a listening test.

Two passes in Chrome at 60 Hz gave these times in ms per frame. Each range spans the means of the two passes. The worst column is the slowest frame in either pass.

| Take | Page mean | Page worst | Sampler mean | Sampler worst |
| --- | ---: | ---: | ---: | ---: |
| First ten seconds | 0.027–0.029 | 0.325 | 0.033–0.035 | 0.645 |
| Ten cuts a second | 0.026–0.044 | 0.295 | 0.066–0.214 | 1.760 |

The stress take deliberately stacks a rescue, a gulp, a score and a blade every 100 ms. It reached −8.1 LUFS and −1.8 dBTP. Use it for headroom and cost measurements only.
