---
"@headless-primitives/tabs": patch
---

The UMD bundle now assigns the global `HeadlessPrimitivesTabs`, with a capital `T`, as the bundles of the other packages do. Before, it assigned `HeadlessPrimitivestabs`. If your code reads the classes from the old global, use the new name. The elements, `import` and `require()` do not change.
