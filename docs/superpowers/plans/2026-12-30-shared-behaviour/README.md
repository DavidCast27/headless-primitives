# Shared behaviour — Plan

Move the behaviour that every component wrote for itself into small classes in `packages/vanilla/utils`, with one contract test for all components.

**Design and decisions:** [`docs/superpowers/specs/2026-12-30-shared-behaviour-design.md`](../../specs/2026-12-30-shared-behaviour-design.md). Read it before any part.

## How to start

The owner says which part. That is the go for every PR of that part, and only for that part.

| The owner says               | Do     | File                                         |
| ---------------------------- | ------ | -------------------------------------------- |
| "vamos a hacer los urgentes" | Part 0 | [00-urgent-bugs.md](00-urgent-bugs.md)       |
| "vamos a hacer los tests"    | Part 1 | [01-contract-tests.md](01-contract-tests.md) |
| "vamos a hacer capas"        | Part 2 | [02-layers.md](02-layers.md)                 |
| "vamos a hacer posición"     | Part 3 | [03-position.md](03-position.md)             |
| "vamos a hacer partes"       | Part 4 | [04-parts.md](04-parts.md)                   |
| "vamos a hacer navegación"   | Part 5 | [05-navigation.md](05-navigation.md)         |
| "vamos a hacer propiedades"  | Part 6 | [06-properties.md](06-properties.md)         |
| "vamos a hacer lo que queda" | Part 7 | [07-rest.md](07-rest.md)                     |

If a part needs another one that is not finished, say so and offer to start with that one.

## Order

```
0 urgent bugs ─────────────────────────────── any time, on its own
1 contract tests ──> 2 layers ──┬──> 3 position ──┐
                                └──> 4 parts ─────┴──> 5 navigation
6 properties ──────────────────────────────── any time, on its own
7 rest ────────────────────────────────────── any time, except the PRs that name another part
```

| Part | PRs | Can run at the same time                  | Issues it closes                                                 |
| ---- | --- | ----------------------------------------- | ---------------------------------------------------------------- |
| 0    | 5   | All                                       | #264 #265 #268 and two faults with no issue                      |
| 1    | 10  | 1.1 to 1.5; the browser tests are a chain | #296                                                             |
| 2    | 11  | After the pilot: seven                    | #263 #272 #274 #275 #276 #278 #279 #282 #283 #291 #293 #300 #303 |
| 3    | 8   | Three at the start, two after the pilot   | #267 #269 #277 #294                                              |
| 4    | 9   | After the shared class: six               | #266                                                             |
| 5    | 17  | Eight after the pilot, then three         | #286 #287 #290                                                   |
| 6    | 7   | Two, then five                            | #281 #288 #289 #292                                              |
| 7    | 16  | Most                                      | #251 #252 #253 #270 #271 #273 #280 #284 #285 #295 #297 #298 #299 |

New components (#58, #61, #62, #63, #66, #68, #69, #70, #72) come after part 5. Their issues ask only for "Vitest + happy-dom" tests: each one also has to register in the contract test.

## How to run a part

Do these steps in order. They hold for every part.

1. **Check that the plan is still true.** The plan was written on `ce6fb7b2` (2026-12-30). Fetch `origin/main`, read what changed since then in the files of the part, and check that its issues are open with `gh issue view`. Correct the part file in its first PR if something moved. If a decision no longer holds, ask the owner.
2. **Check the decisions of the owner** that the part file lists, in the table of the design. If one is not taken, ask it with its recommendation, one at a time, and go on with the PRs that do not need it. Read also the section "Decision for the owner" of each issue of the part: if it has a question that the table does not answer, ask that too.
3. **See what is already done.** There is no list of states here, because parallel PRs would conflict on it. The state is in GitHub: every PR of this plan has the line `Plan: shared-behaviour <number>` in its description.
   `gh pr list --state all --search '"Plan: shared-behaviour 2." in:body'`
   Somebody can also fix an issue outside this plan. Before you start a PR, look for its issue number in the open PRs and in the worktrees (`git worktree list`). If the work is there, do not repeat it.
   The other half of the state is `known-failures.ts` in the browser tests (part 1): what is in it is not done.
4. **Open every PR that can start now**, one agent for each, at the same time.
5. **When a PR is merged**, start the ones that waited for it.
6. **When the last PR of the part is merged**, run the check at the end of the part file, close the issues whose criteria are all met, and tell the owner.

## Rules for every PR

**Branches**

- One PR for each number of the plan, against `main`.
- A PR that needs one that is not merged is stacked: its base is that branch, and its description starts with "Stacked on #N: merge that one first". CI does not start by itself there: `gh workflow run ci.yml --ref <branch>`.
- The owner merges, with squash. Never merge. After the base of a stacked PR is merged: `git rebase --onto origin/main <old-base> <branch>`, push with `--force-with-lease`, and change the base of the PR to `main`, without waiting to be told.
- Do not stack only because two PRs touch similar files. Check with `git merge-tree` that they merge in any order.
- Every agent that writes code has its own worktree. Do not delete worktrees or branches that you did not create.

**Work**

1. Tests first. For a cell of the contract test: remove it from `known-failures.ts`, see it fail, then fix it.
2. The list in `known-failures.ts` only gets shorter. A PR never adds a line for a cell that passed. If a cell starts to pass thanks to your PR, remove its line, also when it is assigned to another PR: CI fails until you do.
3. **A fix is on by default.** An option exists only for a real difference between components, written in the design. Never add an option to turn a fix on.
4. If you find the same fault in a component that is not in your PR, do not leave it as a "known limit" of the PR. Add the cell to the contract test and to `known-failures.ts` with the number of the PR that will fix it, and tell the coordinator. Do not open issues.
5. Before each push, an independent reviewer with fresh context reads the diff. Fix what it finds and have it confirm. A finding blocks the PR if it is a regression or is serious. The rest goes in one list to the owner.
6. If behaviour changes, check it in real Chromium with real mouse and keyboard, against `main`. The contract test does most of this.
7. A changeset for each visible change, one for each package. Docs of the component in the same PR.
8. Done means: CI green, no conflicts, reviewer satisfied. Then tell the owner.

**Text**

- Code, comments, commits, changesets and PRs in English. Docs pages, ADRs and `AGENTS.md` in neutral Spanish.
- Conventional Commits, with no attribution lines. PR descriptions end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- `Closes #N` only if the PR meets every criterion of the issue. If not, `Refs #N`.
- Every PR description has the line `Plan: shared-behaviour <number>`.

**What an agent needs in its brief:** the number of the PR, the path of the design and of the part file, the rules above, and its worktree. Nothing else has to be explained again.

## Things that cost time before

- Build after creating a worktree: `pnpm install --frozen-lockfile && pnpm build`. The tests of a component import `utils` from its `dist`: build `utils` again after a change in it.
- happy-dom has no layout, no transitions and no `checkVisibility()`, and does not upgrade elements that exist when a tag is defined. Version 14 also ignores `signal` in `addEventListener`, which `Layer` needs: that is why #296 comes first.
- A test that sends a key to an element that does not have the focus proves nothing. That is how arrow keys were broken in the menus while their tests passed (#156).
- Do not download browsers on the machine of the owner. Use the Chromium that is installed: see part 1.
- Never kill a process that you did not start.
- `git push` can hang after it has updated the branch. Run it with a time limit and compare `git ls-remote` with `git rev-parse HEAD`.
- Under heavy load, `trigger-tabindex.test.ts` of `utils` and the toolbar tests can time out. Run them alone before you believe a failure.

## Research

Facts with `file:line`, read or measured on `ce6fb7b2` and `581bd5ba`. Read the one of your part.

- [closing-inventory.md](research/closing-inventory.md): what each of the 12 layers does today, which differences are real, and the tests that fix them.
- [closing-matrix.md](research/closing-matrix.md): 580 checks in Chromium, 59 failures.
- [closing-matrix-scripts.md](research/closing-matrix-scripts.md): the scripts that measured them, to port in part 1.
- [navigation-position-parts-inventory.md](research/navigation-position-parts-inventory.md): the same for the other pieces.
- [prior-art.md](research/prior-art.md): the browser platform and eight libraries, the bugs they had, and the rules they ended up with.
