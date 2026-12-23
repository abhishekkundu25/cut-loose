# Tickets of phase 2: the game

Outline: [../../specs/2-game.md](../../specs/2-game.md)

| # | Ticket | Blocked by | Files | Status |
|---|---|---|---|---|
| 01 | [Sound and music, by Astra](01-sound.md) | none | `src/sound/`, `docs/sound.md` | done, 7a1dd85 |
| 02 | [A picture one cannot look away from](02-picture.md) | none | `src/render/`, `src/picture/`, `src/page/`, `src/main.ts`, `index.html`, `docs/picture.md` | running |
| 03 | The full rules: food, moons, sets, records | phase 1, tickets 01 and 02 | `src/rules/`, `docs/rules.md` | waiting |
| 04 | The page of the full game: title, first run, end, settings, phones | 03 | `src/page/`, `src/main.ts`, `index.html`, `public/` | waiting |
| 05 | Fresh eyes, second round, speed, clean-up | 04 | all | waiting |

**Lock file:** `src/contract.ts`, optional additions only, each in a commit of its own.

## Departures from the plan

- 01 and 02 start before phase 1 has its verdict: the user has played the test and said "nice but plain". If the throw or the choice fails after all, what they make is lost.
