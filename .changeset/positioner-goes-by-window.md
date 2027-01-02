---
"@headless-primitives/utils": minor
---

`Positioner` has the option `goesByWindow`, for a panel with any content, such as a popover. It never lines up with the other edge of its anchor: without room, it moves along the window, and stays `gap` away from its edges. If it is taller than the container that cuts it, it opens on the side where the window has room.

New function `ignorePressesForTrigger(root, { panel, trigger, openedAt }, signal)`, for a panel that can cover its trigger. For half a second after the panel opens, nothing in it gets a press that was for the trigger, nor the click of that press. `isForCoveredTrigger(event, trigger, openedAt)` only says whether an event is one of those.

`Positioner` also knows the scale of the ancestors of a panel that is closed with `scale: 0`, so its first place is the right one.
