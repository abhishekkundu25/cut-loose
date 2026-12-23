# Phase 1: does the throw work?

## Problem Statement

Four judges called Cut Loose the most addictive of ten ideas, but nobody has felt it. Two things can kill it. The throw may be weak in real physics, and a push that is added by hand would be a lie that players feel. And the choice when and where to cut may be none: if every lap is the same, it is tapping in a fixed rhythm.

## Solution

The smallest thing that answers both: one plain jelly on a real orbit around a black hole, drawn out by its real tide, cut by a swipe, with laps counted and an instant new go. Next to it the same game without jelly, played thousands of times by hands made of code. If the numbers say no, we stop here and say so.

## How the throw comes about

A long body on a round orbit turns once in a lap. Its near end is too slow for where it is and wants to fall, its far end is too fast and wants to leave, and they hold each other. Its middle is at distance r, the middle of the part that is kept is at r + d. Once cut free, that part is at the lowest point of a new orbit, whose highest point is about **7 d** farther out (for a small d / r). Three things make d larger: a longer tail (more is given up), a jelly that is drawn out more (one has waited), and a smaller orbit does so through the tide. So *when* and *where* both count, and nothing has to be added.

What pulls the other way: the lowest point of the new orbit is hardly higher than before, so the drain has to bring the jelly round again. After the cut the part turns as fast as before, though its new orbit is slower, so it tumbles, and the next tail may point elsewhere. Jelly swings back when it is cut. Only an experiment tells what all that does.

## User Stories

1. As a player, I want to see the jelly circle the hole at once, so that I know what the danger is without a word.
2. As a player, I want the jelly to come nearer by itself, so that waiting is a risk.
3. As a player, I want to see the near end drawn out longer the closer I am, so that I can read the danger from the jelly.
4. As a player, I want to swipe across the tail and see it come off in the same frame, so that the cut is mine.
5. As a player, I want the tail to fall into the hole, so that I see what I paid.
6. As a player, I want the rest to be thrown outwards at once and visibly, so that a good cut feels great.
7. As a player, I want a late cut to throw me much farther than an early one, so that I am tempted to wait.
8. As a player, I want a larger tail to throw me farther but leave me smaller, so that where I cut is a choice as well.
9. As a player, I want no two laps to ask for the same moment, so that I have to look and not count.
10. As a player, I want to know why I was swallowed, so that I know what to do better.
11. As a player, I want a new go within a second, so that I do not stop.
12. As a player, I want my laps counted and my best kept, so that I have something to beat.
13. As a player on a phone, I want the jelly large enough and slow enough for a thumb, so that the swipe is fair.
14. As a player with a mouse, I want the same game by pressing and dragging.
15. As a beginner, I want the first cut to work out nearly always, so that I feel the throw before I learn to wait.
16. As a player who cuts off the wrong end, I want to be told what to do instead, so that I do it right the next time.
17. As the maker, I want the height of a throw against time and place of the cut as a table and a curve, measured in real jelly, so that I can decide to go on or stop.
18. As the maker, I want hands made of code to play thousands of runs, so that I know that waiting well beats waiting by the clock.
19. As the maker, I want to play the test on my computer and phone, so that I can feel it myself.

## Implementation Decisions

- **World.** The jelly is the soft body of the engine. Each of its points gets the pull at its own place, `pull / r²`, in every step of the simulation. Nothing else moves it but the drain. The tide is not made, it follows.
- **Honesty.** No push at the cut, no change of pull around it, no magnet. What may be chosen freely: pull, size of the orbit, softness, damping, drain, size of the jelly, pace of time.
- **Cut.** In the plane through the swipe and the eye, as in the siblings of this game. The part with the outer end stays the player's, the other falls. Cutting off the outer end is told apart.
- **The view stands still** with the hole in the middle, so that a swipe goes where one aims. The whole flight fits the picture on an upright phone.
- **Contract.** The parts talk only through the shared contract. The world tells after a cut how high the throw will go, so that rules and picture can use it at once.
- **A flat world** without jelly implements the same contract, so that rules can be tuned and pages built before the real one is there, and it is kept as the fast one for tests.

## Testing Decisions

- Tests look only at what the contract tells: commands and strokes in, events and flight out. Prior art: the tests of the bench and of the flat bench in Thin Skin.
- The orbit without cut is compared with the exact one for a point (energy, laps, how fast it sinks).
- The throw is compared with the formula above, and what differs is explained.
- The players of code need a shaky hand: an error in place, in time and in seeing.

## Pass or stop

Measured in real jelly, at the settings that are to be played:

- **Throw:** from the same orbit, a cut as late as a good hand can make it raises the highest point by at least **twice** as much as one at the first moment that a tail can be seen, with the same share given up. And the late throw is at least a quarter of the height of the picture.
- **Place:** at the same moment, giving up 40% throws at least 1.5 times as far as giving up 20%.
- **Choice:** played by code, the best fixed rhythm gets at most two thirds of the laps of a hand that looks, and both always cutting early and always cutting at the last moment are clearly worse than something between.
- **Smooth:** script below 4 ms per frame in the mean and none above 16.7 ms in 20 seconds, paced at 60 per second, at 1280x800 and 390x844.

If one of the first three cannot be reached honestly, that is the result, and the report says what was tried.

## Out of Scope

Music and sound, a finished look, liquids, morsels to eat, moons and second holes, records beyond the best of laps, sharing, Windows, publishing.

## Principles

- **experience-first, exhaust-the-design-space:** the swipe and the orbit are new here, so several settings and ways to cut are tried in a throwaway page before anything is built for good.
- **explain-the-number:** each line of "Pass or stop" was written before the first run, and each result names what limits it.
- **foundational-thinking, model-the-domain:** the contract with one flight and one hole stands before the logic.
- **subtract-before-you-add:** the repository starts with the engine alone, and takes from its siblings only what it uses.
- **separate-before-serializing-shared-state:** each ticket has its own folder, and the contract is the only file that all read.
