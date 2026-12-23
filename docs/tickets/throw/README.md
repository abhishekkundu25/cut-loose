# Tickets of phase 1: the throw

Spec: [../../specs/1-throw.md](../../specs/1-throw.md)

| # | Ticket | Blocked by | Files | Status |
|---|---|---|---|---|
| 01 | [Real jelly on a real orbit](01-world.md) | none | `src/world/`, `src/arena`, `src/physics`, `src/geometry`, `src/wasm`, `native/`, `tests/world*`, `scripts/world*`, `world.html`, `docs/world.md` | done, 7574cd3: throw 2.34 (2 wanted), 26% of the picture (25%), place 3.25 (1.5), smooth: pass |
| 02 | [Is there a choice?](02-choice.md) | none | `src/rules/`, `scripts/rules*`, `flat.html`, `docs/rules.md` | passed at c75890e (rhythm 0.48, clock 0.25, always early 0.56 of the best that dares), writes its report |
| 03 | [A page to feel it](03-page.md) | 01 for its last step | `index.html`, `src/main.ts`, `src/page/`, `src/picture/`, `src/render/`, `docs/picture.md` | done, f746f38 |
| 04 | Pass or stop | 01, 02, 03 | this folder, `docs/specs/`, `README.md` | **pass**, 24 December |

**Lock file:** `src/contract.ts`. Only additions that are optional, in a commit of their own, and named in the report.

**Waves:** 01, 02 and 03 together, since their files are apart. 03 begins on the flat world that 02 commits first, and goes over to the real one when 01 has committed it. 04 is the orchestrator's.

## Departures from the plan

- No worktree for each slice: the tool that starts the helpers cannot make them for another repository, so all work in one folder, each in its own files, and commit only those paths. It worked for Thin Skin.
- Work goes to `main`, since the repository is new and nothing of it is published.
- Phase 2 has only an outline until phase 1 has passed.
