---
"@headless-primitives/utils": patch
---

Make the `hidden` attribute hide the `hp-command` and `hp-hover-card` elements too. Their 11 tags were missing from the shared `[hidden]` rule of `base.css`, so a `display` set in your own CSS kept them visible: the hover card and the `hp-command` root always, and the parts of the palette until they were defined.

The `hp-command` elements no longer have their own `[hidden]` rule. With `hidden="until-found"`, `hp-command` is left to the browser like every other element; the parts of a palette that has loaded stay `display: none`, because the palette skips them.
