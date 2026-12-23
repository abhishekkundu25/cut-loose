# 01: Real jelly on a real orbit

**What to build:** the world of the contract with the soft body of the engine. A jelly circles the hole, sinks, is drawn out by the tide, can be cut by a swipe, the tail is swallowed and the rest is thrown. And the answer whether the throw is worth a game.

**Blocked by:** none. **Status:** running

- [ ] A first version that plays (launch, orbit, cut, throw, swallowed) is committed early, even if rough, because 03 waits for it
- [ ] `tests/world.test.ts`: without a cut the middle follows the exact orbit of a point, and energy is lost only to the drain
- [ ] A test that nothing is added at a cut: momentum and energy of both parts together are the same before and after, within what the cut itself takes out of the soft body
- [ ] `docs/world.md`: a table of how high a throw goes against the moment and the share given up, in real jelly, next to the formula with 7 d, and what makes the difference
- [ ] The settings (pull, orbit, softness, damping, drain, size, pace) that make the throw largest and best to see, found by a search, with what was tried
- [ ] What tumbling does after a cut: how long until there is a tail to cut again, and whether that varies from lap to lap in a way that one can see coming
- [ ] The jelly never breaks, turns inside out or freezes near the hole, over 200 flights
- [ ] Each line of "Pass or stop" on throw, place and smooth is answered with numbers
