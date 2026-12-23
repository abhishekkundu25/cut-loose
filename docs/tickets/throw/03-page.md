# 03: A page to feel it

**What to build:** a page on which the user can feel the throw on a computer and a phone: hole, jelly, blade, laps, best, a new go at once. Plain, but clean, smooth and good to look at, since feel depends on it.

**Blocked by:** none for the beginning, 01 for the last step. **Status:** done

- [x] Works on the flat world first (`?flat`), and on the real one as soon as it is in the repository. Both play in the same page
- [x] The jelly is drawn by the engine's stage. The hole is dark with a bright rim and bends the stars behind it, and one sees where the rim is to a pixel. Measured in 360 directions: at most 0.8 pixels off, at every level of detail
- [x] The swipe leaves its line in the same frame, and the straight cut that will be made can be seen while the finger is down
- [x] A cut can be felt with the eyes alone: the snap, the tail that falls, the way of the throw. Dots run ahead to its top, and real jelly flew within 0.08 m of them in the middle of 108 throws, 0.13 m in 80 of 100 and 0.4 m in 95
- [x] The view holds still, and the whole flight fits at 390x844 and 1280x800, up to a late cut of 30%. One of 40% leaves the picture for one or two seconds, and a mark at the edge shows where the jelly is
- [x] Texts say what to do next, never only what went wrong, and there are at most three
- [x] From swallowed to a new go in less than a second, by one touch anywhere: 0.25 s in which a hand that still cuts does nothing, then 30 to 70 ms
- [x] Frames measured as the spec says, on a build, without screenshots while measuring. Mean 0.4 to 0.8 ms, worst 4.9 to 8.0, but one frame of 20.8 in one of twelve runs. The table is in docs/picture.md
