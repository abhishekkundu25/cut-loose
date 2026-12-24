# Tickets of phase 2: the game

Spec: [../../specs/2-game.md](../../specs/2-game.md)

| # | Ticket | Blocked by | Files | Status |
|---|---|---|---|---|
| 01 | [Sound and music, by Astra](01-sound.md) | none | `src/sound/`, `docs/sound.md` | done, 7a1dd85 |
| 02 | [A picture one cannot look away from](02-picture.md) | none | `src/render/`, `src/picture/`, `src/page/`, `src/main.ts`, `index.html`, `docs/picture.md` | done, a262d7f |
| 03 | [A run that leads somewhere](03-rules.md) | phase 1 | `src/rules/`, `src/world/`, `flat.html`, `docs/rules.md`, `docs/world.md` | done, 826c8a7 |
| 04 | [The page of the game](04-page.md) | 03 for its events | `src/page/`, `src/picture/`, `src/render/`, `src/main.ts`, `index.html`, `public/`, `docs/page.md`, `docs/picture.md` | done, 134caa1 |
| 06 | Sounds of the escape, records and the next hole, by Astra | contract of 03 (6ebe779) | `src/sound/`, `docs/sound.md` | done, eec202e |
| 05 | [Second round, after fresh eyes](05-second-round.md) | review of b105b97 | `src/rules/`, `src/world/` and `src/page/`, `src/picture/`, `src/main.ts`, as before | done, f60b6d5 |

**Lock file:** `src/contract.ts`, optional additions only, each in a commit of its own.

## Departures from the plan

- 01 and 02 start before phase 1 has its verdict: the user has played the test and said "nice but plain". If the throw or the choice fails after all, what they make is lost.
- The spec of phase 2 was written after 01 and 02 were done, since the numbers of phase 1 had to be known first.
