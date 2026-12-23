# Phase 2: the game

## Problem Statement

Phase 1 has passed: the throw is honest and strong, daring well beats every rhythm, the look and the sound are there, and the user calls it nice. But a run has no shape. One goes round, cuts, and is swallowed; a lap is worth the same as the one before it, the only record is the number of laps, and the first run is slow. The sibling Thin Skin showed what follows from that: people go again for five runs, and then the reason fades.

## Solution

A run gets a goal that everybody understands and few reach: **to escape**. A jelly that is large enough and cuts at the last moment is flung away for good, and that is no longer an end but a triumph: it flies on to the next hole, which is hungrier. Around it, new things come one at a time, every run ends on the nearest thing one could have reached, and there is something to bring back tomorrow.

## User Stories

1. As a new player, I want the first cut to matter within three seconds, so that I am not bored before I have begun.
2. As a new player, I want to be thrown out well by my first cut, so that I know what the game is about.
3. As a new player, I want three or four words at most, each telling me what to do next, so that I need no explanation.
4. As a player, I want to escape a hole by one great throw, so that I have something to dream of.
5. As a player, I want to see beforehand that an escape is within reach, so that I decide to dare it.
6. As a player, I want an escape to be the greatest picture and sound of the game, so that I tell somebody about it.
7. As a player who has escaped, I want to arrive at another hole at once, with my laps and my jelly, so that the run goes on.
8. As a player, I want each hole to be a little hungrier, so that it never gets easy.
9. As a player, I want something new to look at and to learn at least every third run in my first ten runs, so that I am curious.
10. As a player, I want each new thing to be understood by seeing it once, so that it never feels unfair.
11. As a player, I want a run to end with how near I was to something, so that I want it again.
12. As a player, I want to know what to do better, in words that say what to do, so that I get better.
13. As a player, I want a last-moment cut to be measured, as in "0.08 seconds left", so that I can boast.
14. As a player, I want my best laps, my latest cut and my highest throw kept, so that there is more than one way to a record.
15. As a player, I want each of the thirteen jellies to keep how far I got with it, so that I want to see them all home.
16. As a player, I want a new best to be felt when it happens, in the run, and not only at the end.
17. As a player, I want a run of the day that is the same for everybody, so that I can compare with a friend.
18. As a player who misses a day, I want to lose nothing by it.
19. As a player, I want to send a picture of my best moment, so that others want to beat it.
20. As a player on a phone, I want to play with one thumb and see all sweets, so that nothing hides at the edge.
21. As a player with a mouse, I want the same.
22. As a player on a train, I want to pause by leaving the page and go on when I come back.
23. As a player, I want music, effects, vibration and movement to be mine to turn down.
24. As a player without a net, I want the game to open anyway.
25. As a player with a weak device, I want it smooth, even if it looks simpler.
26. As a player who cannot tell colours apart, I want to know myself from the sweets.
27. As the maker, I want coded hands to show that daring still wins, that no trick does, and how often a tenth and twentieth run end with something new.
28. As the maker, I want to publish it only when I say so.

## Implementation Decisions

- **Escape.** Flung away for good with enough jelly left counts as an escape, with too little it stays an end. How much is enough, and how the player sees that it is within reach, is found with the hands of code: an average hand should escape in about one run of eight, a good one in every second.
- **Next hole.** The world takes a new hole by the command that is there. What changes from hole to hole (size, pull, drain, the other way round, fewer sweets) comes one at a time and in the same order for everybody.
- **Guests.** At most two kinds of new things in the sky, chosen by trying: they must be real (an orbit, a pull or a body to touch), be understood at first sight, and give the daring a reason, not punish them. No hazard that one can only avoid by luck.
- **Honesty.** As in phase 1: no push, no magnet, no rigged near miss. Every number that is told is true.
- **Records** are kept on the device: laps, holes escaped, the latest cut, the highest throw, and for each jelly its best.
- **The run of the day** follows from the date alone, without a server, and the first go counts. No streaks.
- **The contract** gains what rules and page need as optional events. The parts still talk through nothing else.

## Testing Decisions

- Rules are tested by what goes in and out through the contract, and by the hands of code that phase 1 left, on the flat world and in samples on real jelly.
- "Choice" of phase 1 is a test from now on: a fixed rhythm gets at most two thirds of the laps of a hand that looks.
- The page is tested from a build in headless Chrome and WebKit at 390x844, 844x390 and 1280x800, silently.

## Pass

- The first cut matters within 3 seconds in the first run, and within 4 later.
- A coded average hand: median run 45 to 120 seconds, a tenth run ends with something new in at least half of all cases, a twentieth in a third.
- Script below 4 ms per frame in the mean, no frame above 16.7 ms in 20 seconds at normal speed, and none above 33 ms with the processor slowed four times.
- Every text answers "what do I do now".

## Out of Scope

Servers, accounts, rankings, coins, ads, shapes other than the round one, playing together, publishing.

## Principles

- **experience-first:** the escape and the first ten seconds come before everything that is only more.
- **explain-the-number:** each line under "Pass" is measured the same way by whoever builds and whoever reviews.
- **model-the-domain:** a run is a small state machine (ready, flying, escaped, over), not a set of flags.
- **subtract-before-you-add:** what the page of phase 1 has for tests only goes when its successor stands.
- **separate-before-serializing-shared-state:** rules and page work at the same time, each in its own folder.
