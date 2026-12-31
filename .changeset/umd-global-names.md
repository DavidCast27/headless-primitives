---
"@headless-primitives/avatar": patch
"@headless-primitives/breadcrumb": patch
"@headless-primitives/label": patch
"@headless-primitives/progress": patch
"@headless-primitives/separator": patch
---

The UMD bundle now assigns the global of its own package. Before, `avatar`, `label`, `progress` and `separator` assigned `HeadlessPrimitivesSwitch`, and `breadcrumb` assigned `HeadlessPrimitivesSlider`. On a page that loaded two of the packages that shared a name from `<script>` tags, such as `avatar` and `label`, the last one to load replaced the global of the other.

The names are now `HeadlessPrimitivesAvatar`, `HeadlessPrimitivesBreadcrumb`, `HeadlessPrimitivesLabel`, `HeadlessPrimitivesProgress` and `HeadlessPrimitivesSeparator`. If your code reads one of these five packages from the old global, use the new name. The elements, `import` and `require()` do not change.
