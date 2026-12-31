# Scripts of the navigation, position and parts inventory

The checks marked **[B]** in [navigation-position-parts-inventory.md](navigation-position-parts-inventory.md), run on 2026-12-30. They are kept to be ported to the browser tests when parts 3, 4 and 5 start. The local paths are replaced by `<PLAYWRIGHT>`, `<CHROMIUM>` and `<PACKAGES>`.

| Script                    | Part | What it measures                                                             |
| ------------------------- | ---- | ---------------------------------------------------------------------------- |
| `matrix.mjs`              | 5    | Disabled, hidden and inert items, direction and modifier keys, in every list |
| `nested.mjs`, `extra.mjs` | 5    | Nested items, removal of the focused item, keys from inside a panel          |
| `pos.mjs`                 | 3    | Flip, shift, direction, scroll boxes                                         |
| `life.mjs`                | 4    | Late, replaced, moved and cloned parts                                       |

## `matrix.mjs`

```js
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("<PLAYWRIGHT>/");
const { chromium } = require("playwright-core");
const V = "<PACKAGES>/";
const css = fs.readFileSync(V + "utils/src/base.css", "utf8");
const exe = "<CHROMIUM>";
const browser = await chromium.launch({ executablePath: exe });
console.log("chromium", browser.version());
const L = ["a", "b", "c", "d"],
  N = { a: "Alpha", b: "Beta", c: "Gamma", d: "Delta" };
// attrs: extra attributes for item b
const C = {
  tabs: {
    pk: ["tabs"],
    next: "ArrowRight",
    item: "hp-tab",
    h: (x) =>
      `<hp-tabs value="a"><hp-tab-list>${L.map((i) => `<hp-tab id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-tab>`).join("")}</hp-tab-list>${L.map((i) => `<hp-tab-panel value="${i}">${i}</hp-tab-panel>`).join("")}</hp-tabs>`,
  },
  "radio-group": {
    pk: ["radio-group"],
    next: "ArrowRight",
    item: "hp-radio",
    h: (x) =>
      `<hp-radio-group value="a">${L.map((i) => `<hp-radio id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-radio>`).join("")}</hp-radio-group>`,
  },
  "toggle-group": {
    pk: ["toggle", "toggle-group"],
    next: "ArrowRight",
    item: "hp-toggle",
    h: (x) =>
      `<hp-toggle-group type="multiple">${L.map((i) => `<hp-toggle id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-toggle>`).join("")}</hp-toggle-group>`,
  },
  toolbar: {
    pk: ["toolbar"],
    next: "ArrowRight",
    item: "button",
    h: (x) =>
      `<hp-toolbar label="t">${L.map((i) => `<button id="${i}" ${x[i] ?? ""}>${N[i]}</button>`).join("")}</hp-toolbar>`,
  },
  "tag-group": {
    pk: ["tag-group"],
    next: "ArrowRight",
    item: "hp-tag",
    h: (x) =>
      `<hp-tag-group aria-label="t">${L.map((i) => `<hp-tag id="${i}" value="${i}" removable ${x[i] ?? ""}><hp-tag-content>${N[i]}</hp-tag-content></hp-tag>`).join("")}</hp-tag-group>`,
  },
  accordion: {
    pk: ["accordion"],
    next: "ArrowDown",
    item: "hp-accordion-trigger",
    h: (x) =>
      `<hp-accordion>${L.map((i) => `<hp-accordion-item value="${i}"><hp-accordion-trigger id="${i}" ${x[i] ?? ""}>${N[i]}</hp-accordion-trigger><hp-accordion-content>x</hp-accordion-content></hp-accordion-item>`).join("")}</hp-accordion>`,
  },
  stepper: {
    pk: ["stepper"],
    next: "ArrowRight",
    item: "hp-stepper-item",
    h: (x) =>
      `<hp-stepper value="0"><hp-stepper-list>${L.map((i) => `<hp-stepper-item id="${i}" ${x[i] ?? ""}>${N[i]}</hp-stepper-item>`).join("")}</hp-stepper-list>${L.map((i) => `<hp-stepper-panel>${i}</hp-stepper-panel>`).join("")}</hp-stepper>`,
  },
  "tree(flat)": {
    pk: ["tree"],
    next: "ArrowDown",
    item: "hp-tree-item",
    h: (x) =>
      `<hp-tree>${L.map((i) => `<hp-tree-item id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-tree-item>`).join("")}</hp-tree>`,
  },
  "navigation-menu": {
    pk: ["navigation-menu"],
    next: "ArrowRight",
    item: "hp-navigation-menu-trigger",
    h: (x) =>
      `<hp-navigation-menu><hp-navigation-menu-list>${L.map((i) => `<hp-navigation-menu-item value="${i}"><hp-navigation-menu-trigger id="${i}" ${x[i] ?? ""}>${N[i]}</hp-navigation-menu-trigger><hp-navigation-menu-content><hp-navigation-menu-link>x</hp-navigation-menu-link></hp-navigation-menu-content></hp-navigation-menu-item>`).join("")}</hp-navigation-menu-list></hp-navigation-menu>`,
  },
  menubar: {
    pk: ["menubar"],
    next: "ArrowRight",
    item: "hp-menubar-trigger",
    h: (x) =>
      `<hp-menubar>${L.map((i) => `<hp-menubar-menu value="${i}"><hp-menubar-trigger id="${i}" ${x[i] ?? ""}>${N[i]}</hp-menubar-trigger><hp-menubar-content><hp-menubar-item value="z">x</hp-menubar-item></hp-menubar-content></hp-menubar-menu>`).join("")}</hp-menubar>`,
  },
  "dropdown-menu": {
    pk: ["dropdown-menu"],
    next: "ArrowDown",
    item: "hp-dropdown-menu-item",
    open: "hp-dropdown-menu-trigger",
    h: (x) =>
      `<hp-dropdown-menu><hp-dropdown-menu-trigger>T</hp-dropdown-menu-trigger><hp-dropdown-menu-content>${L.map((i) => `<hp-dropdown-menu-item id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-dropdown-menu-item>`).join("")}</hp-dropdown-menu-content></hp-dropdown-menu>`,
  },
  select: {
    pk: ["select"],
    next: "ArrowDown",
    item: "hp-select-item",
    open: "hp-select-trigger",
    h: (x) =>
      `<hp-select><hp-select-trigger><hp-select-value></hp-select-value>T</hp-select-trigger><hp-select-content>${L.map((i) => `<hp-select-item id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-select-item>`).join("")}</hp-select-content></hp-select>`,
  },
  combobox: {
    pk: ["combobox"],
    next: "ArrowDown",
    item: "hp-combobox-option",
    open: "input",
    h: (x) =>
      `<hp-combobox><hp-combobox-input></hp-combobox-input><hp-combobox-content>${L.map((i) => `<hp-combobox-option id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-combobox-option>`).join("")}</hp-combobox-content></hp-combobox>`,
  },
  command: {
    pk: ["command"],
    next: "ArrowDown",
    item: "hp-command-item",
    open: "input",
    h: (x) =>
      `<hp-command label="c"><hp-command-input><input type="text"></hp-command-input><hp-command-list>${L.map((i) => `<hp-command-item id="${i}" value="${i}" ${x[i] ?? ""}>${N[i]}</hp-command-item>`).join("")}</hp-command-list></hp-command>`,
  },
};
const OPP = { ArrowRight: "ArrowLeft", ArrowDown: "ArrowUp" };
const page = await browser.newPage();
async function setup(c, x = {}, dir = "ltr") {
  await page.setContent(
    `<!doctype html><html dir="${dir}"><head><style>${css}</style></head><body><button id="before">before</button>${c.h(x)}<button id="after">after</button></body></html>`,
  );
  for (const p of c.pk) await page.addScriptTag({ path: V + p + "/dist/index.umd.cjs" });
  await page.waitForTimeout(80);
  await page.evaluate(() => {
    window.prevented = null;
    window.addEventListener("keydown", (e) => {
      window.prevented = e.defaultPrevented;
    });
  });
}
// Where the user is: focused item, or the aria-activedescendant / highlighted one.
const at = (item) =>
  page.evaluate((item) => {
    const a = document.activeElement;
    const d = a?.getAttribute?.("aria-activedescendant");
    if (d) return document.getElementById(d)?.id ?? "?" + d;
    if (a?.matches?.(item)) return a.id;
    const h = document.querySelector(item + "[data-highlighted]");
    return h ? h.id : "(" + (a?.id || a?.localName) + ")";
  }, item);
// Go to a given item with the keyboard only.
async function start(c) {
  if (c.open) {
    await page.click(c.open);
    await page.waitForTimeout(80);
  } else {
    await page.focus("#before");
    await page.keyboard.press("Tab");
  }
}
async function goto(c, id) {
  for (let i = 0; i < 6 && (await at(c.item)) !== id; i++) {
    await page.keyboard.press(c.next);
    await page.waitForTimeout(15);
  }
  return at(c.item);
}
const rows = {};
const only = process.argv[2]?.split(",");
for (const [name, c] of Object.entries(C)) {
  if (only && !only.includes(name)) continue;
  const r = (rows[name] = {});
  const fromA = async (x) => {
    await setup(c, x);
    await start(c);
    const s = await goto(c, "a");
    if (s !== "a") return "start=" + s;
    await page.keyboard.press(c.next);
    await page.waitForTimeout(30);
    return at(c.item);
  };
  r.next = await fromA({});
  r.disabled = await fromA({ b: "disabled" });
  r.hidden = await fromA({ b: "hidden" });
  r.visHidden = await fromA({ b: 'style="visibility:hidden"' });
  r.inert = await fromA({ b: "inert" });
  await setup(c);
  await start(c);
  await goto(c, "d");
  await page.keyboard.press(c.next);
  await page.waitForTimeout(30);
  r.wrap = await at(c.item);
  await setup(c);
  await start(c);
  await goto(c, "a");
  await page.keyboard.press("End");
  await page.waitForTimeout(30);
  r.End = await at(c.item);
  await setup(c);
  await start(c);
  await goto(c, "a");
  await page.keyboard.press("g");
  await page.waitForTimeout(30);
  r.typeG = await at(c.item);
  await setup(c);
  await start(c);
  await goto(c, "a");
  {
    const other = c.next === "ArrowRight" ? "ArrowDown" : "ArrowRight";
    await page.keyboard.press(other);
    await page.waitForTimeout(30);
    r.otherAxis = await at(c.item);
  }
  await setup(c);
  await start(c);
  await goto(c, "a");
  await page.evaluate((k) => {
    const a = document.activeElement;
    a.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: k,
        altKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
  }, c.next);
  r.altArrowPrevented = await page.evaluate(() => window.prevented);
  if (c.next === "ArrowRight") {
    await setup(c, {}, "rtl");
    await start(c);
    await goto(c, "a");
    if ((await at(c.item)) === "a") {
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(30);
      r.rtlLeft = await at(c.item);
    } else r.rtlLeft = "start=" + (await at(c.item));
  }
  // Tab stops
  const stops = () =>
    page.evaluate(
      (item) =>
        [...document.querySelectorAll(item)]
          .filter((e) => e.tabIndex >= 0 && e.getAttribute("tabindex") !== "-1")
          .map((e) => e.id)
          .join(""),
      c.item,
    );
  if (!c.open) {
    await setup(c);
    r.stops = await stops();
    await setup(c, { a: "disabled" });
    r.stopsFirstDisabled = await stops();
    await page.focus("#before");
    await page.keyboard.press("Tab");
    r.tabFirstDisabled = await at(c.item);
    await setup(c);
    await start(c);
    await goto(c, "b");
    await page.evaluate(() => document.getElementById("b").remove());
    await page.waitForTimeout(60);
    r.stopsAfterRemovingB = await stops();
    r.focusAfterRemoval = await at(c.item);
    await setup(c);
    await page.evaluate(() => {
      const a = document.getElementById("a");
      a.toggleAttribute("disabled", true);
    });
    await page.waitForTimeout(60);
    r.stopsAfterDisablingA = await stops();
  }
}
for (const [n, r] of Object.entries(rows)) console.log(n.padEnd(16), JSON.stringify(r));
await browser.close();
```

## `nested.mjs`

```js
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("<PLAYWRIGHT>/");
const { chromium } = require("playwright-core");
const V = "<PACKAGES>/";
const css = fs.readFileSync(V + "utils/src/base.css", "utf8");
const browser = await chromium.launch({ executablePath: "<CHROMIUM>" });
const page = await browser.newPage();
const load = async (pk, body) => {
  await page.setContent(
    `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`,
  );
  for (const p of pk) await page.addScriptTag({ path: V + p + "/dist/index.umd.cjs" });
  await page.waitForTimeout(100);
};
const S = (p, inner = "") =>
  `<hp-stepper id="${p}" value="0"><hp-stepper-list>${[0, 1].map((i) => `<hp-stepper-item id="${p}${i}">${i}</hp-stepper-item>`).join("")}</hp-stepper-list><hp-stepper-panel id="${p}p0">${inner}</hp-stepper-panel><hp-stepper-panel id="${p}p1">x</hp-stepper-panel></hp-stepper>`;
await load(["stepper"], S("o", S("i")));
console.log(
  "nested stepper",
  await page.evaluate(() =>
    [...document.querySelectorAll("hp-stepper-item,hp-stepper-panel")]
      .map(
        (e) =>
          `${e.id}:${e.dataset.index ?? ""}/${e.dataset.state}/${e.getAttribute("tabindex") ?? ""}`,
      )
      .join(" "),
  ),
);
// The content written before the trigger, with a component of the same kind in it.
for (const [n, item] of [
  ["popover", ""],
  ["select", '<hp-select-item value="a">A</hp-select-item>'],
  ["tooltip", ""],
  ["dropdown-menu", "<hp-dropdown-menu-item>A</hp-dropdown-menu-item>"],
  ["hover-card", ""],
]) {
  const T = (id, inner = "") =>
    `<hp-${n} id="${id}"><hp-${n}-content id="${id}c">${inner}${item}</hp-${n}-content><hp-${n}-trigger id="${id}t">T</hp-${n}-trigger></hp-${n}>`;
  await load([n], T("o", T("i")));
  if (n === "tooltip" || n === "hover-card") {
    await page.hover("#ot");
    await page.waitForTimeout(800);
  } else {
    await page.click("#ot");
    await page.waitForTimeout(80);
  }
  console.log(
    "content before trigger, nested",
    n,
    await page.evaluate(() =>
      ["oc", "ic"].map((i) => i + "=" + document.getElementById(i).dataset.state).join(" "),
    ),
  );
}
await browser.close();
```

## `extra.mjs`

```js
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("<PLAYWRIGHT>/");
const { chromium } = require("playwright-core");
const V = "<PACKAGES>/";
const css = fs.readFileSync(V + "utils/src/base.css", "utf8");
const browser = await chromium.launch({ executablePath: "<CHROMIUM>" });
const page = await browser.newPage();
const load = async (pk, body, dir = "ltr") => {
  await page.setContent(
    `<!doctype html><html dir="${dir}"><head><style>${css}</style></head><body>${body}</body></html>`,
  );
  for (const p of pk) await page.addScriptTag({ path: V + p + "/dist/index.umd.cjs" });
  await page.waitForTimeout(80);
};
const act = () =>
  page.evaluate(() => document.activeElement.id || document.activeElement.localName);
const press = async (k) => {
  await page.keyboard.press(k);
  await page.waitForTimeout(30);
  return act();
};
const TREE = `<hp-tree><hp-tree-item id="p" value="p" expanded>P<hp-tree-group><hp-tree-item id="c1" value="c1">C1</hp-tree-item><hp-tree-item id="c2" value="c2">C2</hp-tree-item><hp-tree-item id="c3" value="c3">C3</hp-tree-item></hp-tree-group></hp-tree-item><hp-tree-item id="q" value="q">Q</hp-tree-item></hp-tree>`;
await load(["tree"], TREE);
await page.keyboard.press("Tab");
const seq = [await act()];
for (const k of ["ArrowRight", "ArrowDown", "ArrowDown", "ArrowDown"])
  seq.push(k + ">" + (await press(k)));
console.log("tree walk down", seq.join(" "));
await load(["tree"], TREE);
await page.focus("#c1");
console.log(
  "tree c1 ArrowLeft >",
  await press("ArrowLeft"),
  "expanded",
  await page.getAttribute("#p", "aria-expanded"),
);
await load(["tree"], TREE);
await page.focus("#c2");
await press("Enter");
console.log(
  "tree c2 Enter: selected",
  await page.evaluate(() => document.querySelector("hp-tree").selected),
  "p expanded",
  await page.getAttribute("#p", "aria-expanded"),
);
await load(["tree"], TREE);
await page.focus("#c1");
console.log("tree tabindex of c1 while focused", await page.getAttribute("#c1", "tabindex"));
await load(
  ["stepper"],
  `<hp-stepper value="0"><hp-stepper-list><hp-stepper-item id="s0">1</hp-stepper-item><hp-stepper-item id="s1">2</hp-stepper-item></hp-stepper-list><hp-stepper-panel><input id="i" value="hello"></hp-stepper-panel><hp-stepper-panel>b</hp-stepper-panel></hp-stepper>`,
);
await page.focus("#i");
console.log(
  "stepper: ArrowLeft in the input of a panel >",
  await press("ArrowLeft"),
  "value",
  await page.evaluate(() => document.querySelector("hp-stepper").value),
);
await load(
  [],
  `<input type="radio" name="r" id="a" checked><input type="radio" name="r" id="b"><input type="radio" name="r" id="c">`,
  "rtl",
);
await page.focus("#a");
console.log("native radio rtl ArrowLeft >", await press("ArrowLeft"));
await load(
  ["avatar"],
  `<div id="x"><hp-avatar><hp-avatar-image alt="x"></hp-avatar-image><hp-avatar-fallback>F</hp-avatar-fallback></hp-avatar></div><div id="y"></div>`,
);
const PX = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
await page.evaluate(() => document.getElementById("y").append(document.querySelector("hp-avatar")));
await page.waitForTimeout(50);
await page.evaluate((s) => {
  document.querySelector("hp-avatar-image").src = s;
}, PX);
await page.waitForTimeout(150);
console.log(
  "avatar moved, then src set: data-state",
  await page.getAttribute("hp-avatar", "data-state"),
  "imgs",
  await page.locator("hp-avatar img").count(),
);
await load(["avatar"], `<hp-avatar><hp-avatar-image alt="x"></hp-avatar-image></hp-avatar>`);
await page.evaluate((s) => {
  document.querySelector("hp-avatar-image").src = s;
}, PX);
await page.waitForTimeout(150);
console.log(
  "avatar not moved, src set: data-state",
  await page.getAttribute("hp-avatar", "data-state"),
);
// Late items: does the root give the new item its state and the tab stop stay single?
const LISTS = {
  tabs: [
    "hp-tabs hp-tab-list",
    `<hp-tabs><hp-tab-list></hp-tab-list></hp-tabs>`,
    `<hp-tab value="z" id="z">z</hp-tab><hp-tab value="y" id="y">y</hp-tab>`,
    "hp-tab",
  ],
  "radio-group": [
    "hp-radio-group",
    `<hp-radio-group></hp-radio-group>`,
    `<hp-radio value="z" id="z"></hp-radio><hp-radio value="y" id="y"></hp-radio>`,
    "hp-radio",
  ],
  stepper: [
    "hp-stepper-list",
    `<hp-stepper value="0"><hp-stepper-list></hp-stepper-list></hp-stepper>`,
    `<hp-stepper-item id="z">z</hp-stepper-item><hp-stepper-item id="y">y</hp-stepper-item>`,
    "hp-stepper-item",
  ],
  tree: [
    "hp-tree",
    `<hp-tree></hp-tree>`,
    `<hp-tree-item value="z" id="z">z</hp-tree-item><hp-tree-item value="y" id="y">y</hp-tree-item>`,
    "hp-tree-item",
  ],
  "toggle-group": [
    "hp-toggle-group",
    `<hp-toggle-group></hp-toggle-group>`,
    `<hp-toggle value="z" id="z">z</hp-toggle><hp-toggle value="y" id="y">y</hp-toggle>`,
    "hp-toggle",
  ],
  toolbar: [
    "hp-toolbar",
    `<hp-toolbar label="t"></hp-toolbar>`,
    `<button id="z">z</button><button id="y">y</button>`,
    "button",
  ],
  "tag-group": [
    "hp-tag-group",
    `<hp-tag-group></hp-tag-group>`,
    `<hp-tag id="z" value="z">z</hp-tag><hp-tag id="y" value="y">y</hp-tag>`,
    "hp-tag",
  ],
  menubar: [
    "hp-menubar",
    `<hp-menubar></hp-menubar>`,
    `<hp-menubar-menu value="z"><hp-menubar-trigger id="z">z</hp-menubar-trigger><hp-menubar-content>c</hp-menubar-content></hp-menubar-menu>`,
    "hp-menubar-trigger",
  ],
};
for (const [n, [into, html, items, sel]] of Object.entries(LISTS)) {
  await load(n === "toggle-group" ? ["toggle", n] : [n], html);
  await page.waitForTimeout(80);
  await page.evaluate(
    ([into, items]) => document.querySelector(into).insertAdjacentHTML("beforeend", items),
    [into, items],
  );
  await page.waitForTimeout(120);
  console.log(
    "late items",
    n,
    await page.evaluate(
      (s) =>
        [...document.querySelectorAll(s)]
          .map((e) => e.id + ":" + e.getAttribute("tabindex"))
          .join(" "),
      sel,
    ),
  );
}
await browser.close();
```

## `pos.mjs`

```js
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("<PLAYWRIGHT>/");
const { chromium } = require("playwright-core");
const V = "<PACKAGES>/";
const css = fs.readFileSync(V + "utils/src/base.css", "utf8");
const browser = await chromium.launch({ executablePath: "<CHROMIUM>" });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
const T = (r, inner = "body") =>
  `<hp-${r}><hp-${r}-trigger>Trigger</hp-${r}-trigger><hp-${r}-content>${inner}</hp-${r}-content></hp-${r}>`;
const C = {
  popover: { h: T("popover"), a: "click" },
  "hover-card": { h: T("hover-card"), a: "hover" },
  tooltip: { h: T("tooltip"), a: "hover" },
  "dropdown-menu": {
    h: T("dropdown-menu", '<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>'),
    a: "click",
  },
  "context-menu": {
    h: T("context-menu", '<hp-context-menu-item value="a">A</hp-context-menu-item>'),
    a: "ctx",
  },
  select: { h: T("select", '<hp-select-item value="a">A</hp-select-item>'), a: "click" },
  combobox: {
    h: `<hp-combobox><hp-combobox-input></hp-combobox-input><hp-combobox-content><hp-combobox-option value="a">A</hp-combobox-option></hp-combobox-content></hp-combobox>`,
    a: "click",
    t: "hp-combobox input",
  },
  menubar: {
    h: `<hp-menubar><hp-menubar-menu value="v"><hp-menubar-trigger>Trigger</hp-menubar-trigger><hp-menubar-content><hp-menubar-item value="a">A</hp-menubar-item></hp-menubar-content></hp-menubar-menu></hp-menubar>`,
    a: "click",
  },
  "navigation-menu": {
    h: `<hp-navigation-menu><hp-navigation-menu-list><hp-navigation-menu-item value="v"><hp-navigation-menu-trigger>Trigger</hp-navigation-menu-trigger><hp-navigation-menu-content>c</hp-navigation-menu-content></hp-navigation-menu-item></hp-navigation-menu-list></hp-navigation-menu>`,
    a: "click",
  },
};
async function run(name, c, wrap, dir = "ltr") {
  const t = c.t ?? `hp-${name}-trigger`,
    k = `hp-${name}-content`;
  await page.mouse.move(790, 5);
  await page.setContent(
    `<!doctype html><html dir="${dir}"><head><style>${css} body{margin:0;height:3000px} hp-${name}-content{width:200px;height:150px;box-sizing:border-box;transition:none!important;animation:none!important;overflow:auto} hp-${name}{display:inline-block} ${t}{display:inline-block;width:80px;height:20px;box-sizing:border-box}</style></head><body>${wrap(c.h)}</body></html>`,
  );
  await page.addScriptTag({ path: V + name + "/dist/index.umd.cjs" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const l = page.locator(t).first();
  if (c.a === "hover") await l.hover();
  else await l.click({ button: c.a === "ctx" ? "right" : "left" });
  await page.waitForTimeout(c.a === "hover" ? 800 : 120);
  const m = () =>
    page.evaluate(
      ([t, k]) => {
        const a = document.querySelector(t).getBoundingClientRect(),
          e = document.querySelector(k),
          r = e.getBoundingClientRect(),
          box = document.getElementById("box")?.getBoundingClientRect();
        return {
          sy: Math.round(scrollY),
          st: e.dataset.state,
          side: e.dataset.side ?? "-",
          v:
            r.top >= a.bottom - 1
              ? "below+" + Math.round(r.top - a.bottom)
              : r.bottom <= a.top + 1
                ? "above+" + Math.round(a.top - r.bottom)
                : "over",
          edge:
            Math.abs(r.left - a.left) < 1
              ? "left"
              : Math.abs(r.right - a.right) < 1
                ? "right"
                : Math.abs(r.left + r.right - a.left - a.right) < 2
                  ? "center"
                  : "dx" + Math.round(r.left - a.left),
          inView: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
          inBox: box
            ? r.top >= box.top - 1 &&
              r.bottom <= box.bottom + 1 &&
              r.left >= box.left - 1 &&
              r.right <= box.right + 1
            : undefined,
          h: Math.round(r.height),
          w: Math.round(r.width),
        };
      },
      [t, k],
    );
  const s = await m();
  return { s, m };
}
const f = ({ sy, st, side, v, edge, inView, inBox, h, w }) =>
  `sy=${sy} ${st} ${v} ${edge} side=${side} inView=${inView}${inBox === undefined ? "" : " inBox=" + inBox} ${w}x${h}`;
const at = (x, y) => (h) => `<div style="position:absolute;left:${x}px;top:${y}px">${h}</div>`;
for (const [name, c] of Object.entries(C)) {
  console.log("== " + name);
  let r = await run(name, c, at(300, 200));
  console.log("  middle   ", f(r.s));
  await page.evaluate(() => window.scrollBy(0, 40));
  await page.waitForTimeout(120);
  console.log("  pagescroll", f(await r.m()));
  r = await run(name, c, at(300, 540));
  console.log("  bottom   ", f(r.s));
  r = await run(name, c, at(700, 200));
  console.log("  right    ", f(r.s));
  r = await run(name, c, at(300, 200), "rtl");
  console.log("  rtl      ", f(r.s));
  r = await run(
    name,
    c,
    (h) =>
      `<div id="box" style="position:absolute;left:200px;top:100px;width:400px;height:240px;overflow:auto;border:1px solid"><div style="height:900px;padding-top:180px;padding-left:20px">${h}</div></div>`,
  );
  console.log("  scrollbox", f(r.s));
}
await browser.close();
```

## `life.mjs`

```js
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("<PLAYWRIGHT>/");
const { chromium } = require("playwright-core");
const V = "<PACKAGES>/";
const css = fs.readFileSync(V + "utils/src/base.css", "utf8");
const browser = await chromium.launch({ executablePath: "<CHROMIUM>" });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const T = (r, extra = "") =>
  `<hp-${r}><hp-${r}-trigger>T</hp-${r}-trigger><hp-${r}-content>${extra}body</hp-${r}-content></hp-${r}>`;
const click = "click",
  hover = "hover",
  ctx = "ctx";
const C = {
  popover: { h: T("popover"), a: click },
  tooltip: { h: T("tooltip"), a: hover },
  "hover-card": { h: T("hover-card"), a: hover },
  "dropdown-menu": {
    h: T("dropdown-menu", '<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>'),
    a: click,
  },
  "context-menu": {
    h: T("context-menu", '<hp-context-menu-item value="a">A</hp-context-menu-item>'),
    a: ctx,
  },
  select: { h: T("select", '<hp-select-item value="a">A</hp-select-item>'), a: click },
  combobox: {
    h: `<hp-combobox><hp-combobox-input></hp-combobox-input><hp-combobox-content><hp-combobox-option value="a">A</hp-combobox-option></hp-combobox-content></hp-combobox>`,
    a: click,
    trigger: "hp-combobox-input",
  },
  collapsible: { h: T("collapsible"), a: click },
  accordion: {
    h: `<hp-accordion><hp-accordion-item><hp-accordion-trigger>T</hp-accordion-trigger><hp-accordion-content>c</hp-accordion-content></hp-accordion-item></hp-accordion>`,
    a: click,
    root: "hp-accordion-item",
  },
  dialog: { h: T("dialog"), a: click },
  "alert-dialog": { h: T("alert-dialog"), a: click },
  drawer: { h: T("drawer"), a: click },
  "navigation-menu": {
    h: `<hp-navigation-menu><hp-navigation-menu-list><hp-navigation-menu-item value="v"><hp-navigation-menu-trigger>T</hp-navigation-menu-trigger><hp-navigation-menu-content>c</hp-navigation-menu-content></hp-navigation-menu-item></hp-navigation-menu-list></hp-navigation-menu>`,
    a: click,
  },
  menubar: {
    h: `<hp-menubar><hp-menubar-menu value="v"><hp-menubar-trigger>T</hp-menubar-trigger><hp-menubar-content><hp-menubar-item value="a">A</hp-menubar-item></hp-menubar-content></hp-menubar-menu></hp-menubar>`,
    a: click,
  },
};
const load = async (name, body) => {
  await page.mouse.move(700, 590);
  await page.setContent(
    `<!doctype html><html><head><style>${css} [data-state="closed"]{transition:none!important}</style></head><body style="padding:60px"><div id="a">${body}</div><div id="b" style="margin-top:200px"></div></body></html>`,
  );
  await page.addScriptTag({ path: V + name + "/dist/index.umd.cjs" });
  await page.waitForTimeout(80);
};
async function act(c, name, nth = 0) {
  const t = page
    .locator(
      c.trigger ??
        (name === "menubar"
          ? "hp-menubar-trigger"
          : name === "navigation-menu"
            ? "hp-navigation-menu-trigger"
            : name === "accordion"
              ? "hp-accordion-trigger"
              : `hp-${name}-trigger`),
    )
    .nth(nth);
  await page.mouse.move(2, 2);
  try {
    if (c.a === hover) await t.hover({ timeout: 600 });
    else if (c.a === ctx) await t.click({ button: "right", timeout: 600 });
    else await t.click({ timeout: 600, force: true });
  } catch (e) {
    return "noclick";
  }
  await page.waitForTimeout(c.a === hover ? 750 : 60);
}
const content = (name) => `hp-${name}-content`;
const st = (name, nth = 0) =>
  page.evaluate(
    ([s, n]) => document.querySelectorAll(s)[n]?.getAttribute("data-state") ?? null,
    [content(name), nth],
  );
const dup = () =>
  page.evaluate(() => {
    const m = {};
    for (const e of document.querySelectorAll("[id]")) m[e.id] = (m[e.id] ?? 0) + 1;
    return Object.entries(m)
      .filter(([, n]) => n > 1)
      .map(([i]) => i.replace(/[\da-f]{8}-[\da-f-]{27}/, "UUID"));
  });
const refs = () =>
  page.evaluate(() => {
    const bad = [];
    for (const e of document.querySelectorAll("*"))
      for (const a of ["aria-controls", "aria-labelledby", "aria-describedby"])
        for (const id of (e.getAttribute(a) ?? "").split(" ").filter(Boolean))
          if (!document.getElementById(id)) bad.push(e.localName + " " + a);
    return bad;
  });
for (const [name, c] of Object.entries(C)) {
  if (process.argv[2] && !process.argv[2].split(",").includes(name)) continue;
  const r = {};
  const root = c.root ?? `hp-${name}`;
  await load(name, c.h);
  await act(c, name);
  r.base = await st(name);
  // late: the root connects empty, its parts 100 ms later
  await load(name, "");
  await page.evaluate(
    ([h, root]) => {
      const t = document.createElement("template");
      t.innerHTML = h;
      const f = document.importNode(t.content, true);
      const el = f.querySelector(root);
      const kids = [...el.childNodes];
      el.replaceChildren();
      document.getElementById("a").append(f);
      setTimeout(() => el.append(...kids), 100);
    },
    [c.h, root],
  );
  await page.waitForTimeout(250);
  r.refsLate = (await refs()).join();
  await act(c, name);
  r.late = await st(name);
  // replaced: the content is replaced by a new one
  await load(name, c.h);
  await page.evaluate((s) => {
    const o = document.querySelector(s);
    const n = document.createElement(s);
    n.innerHTML = o.innerHTML;
    o.replaceWith(n);
  }, content(name));
  await page.waitForTimeout(80);
  await act(c, name);
  r.replacedContent = await st(name);
  // replaced trigger
  const trig =
    c.trigger ??
    (name === "accordion"
      ? "hp-accordion-trigger"
      : name === "menubar"
        ? "hp-menubar-trigger"
        : `hp-${name}-trigger`);
  await load(name, c.h);
  await page.evaluate((s) => {
    const o = document.querySelector(s);
    const n = document.createElement(s);
    if (s !== "hp-combobox-input") n.innerHTML = o.innerHTML;
    o.replaceWith(n);
  }, trig);
  await page.waitForTimeout(80);
  await act(c, name);
  r.replacedTrigger = await st(name);
  // moved closed
  await load(name, c.h);
  await page.evaluate(() =>
    document.getElementById("b").append(...document.getElementById("a").childNodes),
  );
  await page.waitForTimeout(80);
  await act(c, name);
  r.movedClosed = await st(name);
  // moved open
  await load(name, c.h);
  await act(c, name);
  await page.evaluate(() =>
    document.getElementById("b").append(...document.getElementById("a").childNodes),
  );
  await page.waitForTimeout(120);
  const s1 = await st(name);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(c.a === hover ? 700 : 30);
  const s2 = await st(name);
  r.movedOpen =
    s1 +
    (s1 === s2 ? "" : ">" + s2) +
    "/" +
    (await page.evaluate(
      (t) =>
        document.querySelector(t)?.getAttribute("aria-expanded") ??
        document.querySelector(t + " input")?.getAttribute("aria-expanded") ??
        "-",
      trig,
    ));
  await act(c, name);
  r.movedOpenThenAct = await st(name);
  // clone
  await load(name, c.h);
  await page.evaluate(() => {
    const a = document.getElementById("a");
    document.getElementById("b").append(...[...a.childNodes].map((n) => n.cloneNode(true)));
  });
  await page.waitForTimeout(80);
  r.cloneDupIds = (await dup()).join();
  r.cloneChildren = await page.evaluate(
    (s) => [...document.querySelectorAll(s)].map((e) => e.querySelectorAll("*").length).join("|"),
    `hp-${name}`,
  );
  await act(c, name, 1);
  r.cloneOpens = (await st(name, 0)) + "|" + (await st(name, 1));
  console.log(name.padEnd(16), JSON.stringify(r));
}
await browser.close();
```
