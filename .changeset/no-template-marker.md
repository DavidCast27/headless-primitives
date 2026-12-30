---
"@headless-primitives/utils": patch
---

The elements no longer get an empty comment node at the end of their content. `HeadlessElement` let Lit render into the element, and Lit added that node to mark the place of a template that these components do not have.

- With the development build of Lit, an element whose content was replaced failed every later update with `This ChildPart has no parentNode`. React and Vue replace the content that way when they write a text child. The published packages carried the production build of Lit, which does not check this.
- A class that extends `HeadlessElement` and defines `render()` still renders its template.
