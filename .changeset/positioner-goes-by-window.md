---
"@headless-primitives/utils": minor
---

`Positioner` has the option `goesByWindow`, for a panel with any content, such as a popover. It never lines up with the other edge of its anchor: without room, it moves along the window, and stays `gap` away from its edges. If it is taller than the container that cuts it, it opens on the side where the window has room.

With its option `neverCovers`, a panel without room on either side stays next to its anchor, with its end out of view, and does not move over it. It is for an anchor that the user still has to reach, such as the link of a hover card.

New function `ignorePressesForTrigger(root, { panel, trigger })`, for a panel that can cover its trigger. Call it each time that the panel opens. For half a second, nothing in the panel gets a press that was for the trigger, nor the click of that press. `isForCoveredTrigger(event, trigger, openedAt)` only says whether an event is one of those.

`Positioner` also knows the scale of the ancestors of a panel that is closed with `scale: 0`, so its first place is the right one.
