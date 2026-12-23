# 01: Real jelly on a real orbit

**What to build:** the world of the contract with the soft body of the engine. A jelly circles the hole, sinks, is drawn out by the tide, can be cut by a swipe, the tail is swallowed and the rest is thrown. And the answer whether the throw is worth a game.

**Blocked by:** none. **Status:** done

- [x] A first version that plays (launch, orbit, cut, throw, swallowed) is committed early, even if rough, because 03 waits for it
- [x] `tests/world.test.ts`: without a cut the middle follows the exact orbit of a point, and energy is lost only to the drain. After five laps, 94 m of flight, a small jelly is less than 0.1 m off, and its energy by less than 0.1%
- [x] A test that nothing is added at a cut: momentum and energy of both parts together are the same before and after, within what the cut itself takes out of the soft body. Within 1% for each unit of mass
- [x] `docs/world.md`: a table of how high a throw goes against the moment and the share given up, in real jelly, next to the formula with 7 d, and what makes the difference
- [x] The settings (pull, orbit, softness, damping, drain, size, pace) that make the throw largest and best to see, found by a search, with what was tried. The largest throws leave the picture, so these are the largest that stay in it with 30% given up. The drain is thicker near the hole (`Hole.thins`), or a high throw would earn fewer laps than a low one
- [x] What tumbling does after a cut: how long until there is a tail to cut again, and whether that varies from lap to lap in a way that one can see coming. 3 to 12 s, told by the height of the throw, but mostly after 1.0 to 1.2 laps, so the laps alone are a pattern that the rules have to break
- [x] The jelly never breaks, turns inside out or freezes near the hole, over 200 flights
- [x] Each line of "Pass or stop" on throw, place and smooth is answered with numbers: all three pass, the height of the late throw with little to spare (26% of the picture, 25% wanted)
- [x] Not in the plan: the jelly eats what it touches (`morsel`, `ate`), since ticket 02 has found that the choice needs it
