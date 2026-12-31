# Part 6 — Properties

A property works whatever React or Vue assign to it, and whenever they do it.

**Needs:** nothing. 6.4 and 6.5 are easier after the PRs of other parts that change the same component: check with `git merge-tree`.
**Decisions of the owner:** D4 (before 6.7), D5 and D10 (before 6.4).
**Closes:** #281 #288 #289 #292.
**Read:** section 3.2 of [navigation-position-parts-inventory.md](research/navigation-position-parts-inventory.md), and ADR 0011.

This is not a class. The right value after a clear is different for each property, so there are small functions and a guard test that no component can leave.

## PRs

| PR  | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Depends on   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 6.1 | `docs: correct the rule about class fields`. `CLAUDE.md` says that the build emits native fields that hide the accessor of Lit. `tsconfig.base.json` has `useDefineForClassFields: false`, and ADR 0011 (update of 2026-12-25) and `AGENTS.md:70` allow a class field for a property that does not touch the DOM. Check it in a built file, and correct `CLAUDE.md`                                                                                                             |              |
| 6.2 | `test(utils): check every property with cleared and early values`. Extend `utils/src/reactive-properties.test.ts`: `null`, `undefined`, `""`, `NaN`, a wrong type, and a value set before the element is defined, for every public setter of every component, also the ones that Lit does not know. With a list of what fails today that only gets shorter. Add `toBoolean`, `toNumber(value, fallback)` and `oneOf(value, values, fallback)` in `utils/src/property-values.ts` |              |
| 6.3 | `fix(checkbox, toggle-group): accept a value set before the element is defined` (#288). `checked` and `value` need `@property`. Also `form` in `FormAssociatedElement`                                                                                                                                                                                                                                                                                                          | 6.2, 0.1     |
| 6.4 | `fix(tabs, accordion, tree, pin-input): restore the default when a property is cleared` (#281, first half)                                                                                                                                                                                                                                                                                                                                                                      | 6.2, D5, D10 |
| 6.5 | The same for drawer, toast, tooltip, navigation-menu, combobox, callout (`severity`), meter (`max`), resizable-panel (`defaultSize`, `maxSize`) and the items of the menus. Closes #281                                                                                                                                                                                                                                                                                         | 6.2, D5      |
| 6.6 | `fix(stepper): ignore a value that is not a step` (#292), as #181 did in carousel. A `value` equal to the number of steps is not a step either: only `complete()` completes                                                                                                                                                                                                                                                                                                     | 6.2, 0.5     |
| 6.7 | #289, as D4 says. With the recommendation (C), `"false"` is false in the names with a dash and is removed from the DOM. The guide for Vue explains the rest                                                                                                                                                                                                                                                                                                                     | D4           |

6.1 and 6.2 start at the same time. When 6.2 is merged, 6.3 to 6.7 go together.

## Done when

The list of 6.2 is empty, the four issues are closed, and React 19 and Vue 3 were tried with the built packages: set, clear, and set before the definition.
