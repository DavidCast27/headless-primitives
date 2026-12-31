# Scripts of the closing matrix

The scripts that produced [closing-matrix.md](closing-matrix.md) on 2026-12-30. They are kept to be ported in part 1, not to be run as they are: the paths of the browser and of the built packages were local, and are replaced here by `<PLAYWRIGHT>`, `<CHROMIUM>` and `<PACKAGES>`. The markup, the ways to open and close each component and the checks were tested by hand against false failures, so start from them.

## `lib.mjs`

```js
import { createRequire } from "module";
import fs from "fs";
import os from "os";
const { chromium } = createRequire("<PLAYWRIGHT>/")("playwright-core");
const base = "<CHROMIUM>";
const exe =
  base +
  "/" +
  fs
    .readdirSync(base, { recursive: true })
    .find((f) => /chrome-headless-shell$/.test(f) && fs.statSync(base + "/" + f).isFile());
export const V = "<PACKAGES>/";
const read = (f) => fs.readFileSync(V + f, "utf8");
const bundles = {};
const bundle = (n) => (bundles[n] ??= read(n + "/dist/index.umd.cjs"));
const baseCss = read("utils/src/base.css");
export const launch = () => chromium.launch({ executablePath: exe });
export const COMPS = [
  "dialog",
  "alert-dialog",
  "drawer",
  "popover",
  "select",
  "combobox",
  "dropdown-menu",
  "context-menu",
  "menubar",
  "navigation-menu",
  "hover-card",
  "tooltip",
];
export const CONTAINERS = [
  "dialog",
  "alert-dialog",
  "drawer",
  "popover",
  "navigation-menu",
  "hover-card",
];

// Runs before the library: counts listeners on document/window/body and rAF calls; probes keys and clicks.
const PROBE = `(()=>{const A=EventTarget.prototype.addEventListener,R=EventTarget.prototype.removeEventListener;const L=[];
const cap=o=>!!(typeof o==='object'&&o?o.capture:o);
EventTarget.prototype.addEventListener=function(ty,fn,o){const t=this??window;if((t===document||t===window||t===document.body)&&fn&&!(o&&o.signal&&o.signal.aborted)&&!L.some(l=>l.t===t&&l.ty===ty&&l.fn===fn&&l.cap===cap(o))){const l={t,ty,fn,cap:cap(o)};L.push(l);if(o&&o.signal)A.call(o.signal,'abort',()=>{const i=L.indexOf(l);if(i>=0)L.splice(i,1)})}return A.call(this,ty,fn,o)};
EventTarget.prototype.removeEventListener=function(ty,fn,o){const t=this??window;const i=L.findIndex(l=>l.t===t&&l.ty===ty&&l.fn===fn&&l.cap===cap(o));if(i>=0)L.splice(i,1);return R.call(this,ty,fn,o)};
window.__listeners=()=>L.map(l=>(l.t===document?'document':l.t===window?'window':'body')+':'+l.ty).sort();
const raf=window.requestAnimationFrame;window.__raf=0;window.requestAnimationFrame=function(f){window.__raf++;return raf.call(window,f)};
window.__keys=[];window.__clicks=[];
A.call(window,'keydown',e=>{const r={key:e.key,comp:e.isComposing,code:e.keyCode,trusted:e.isTrusted,reached:false};__keys.push(r);r.e=e},true);
A.call(window,'keydown',e=>{const r=__keys.at(-1);r.reached=true;r.prevented=e.defaultPrevented});
A.call(window,'pointerdown',e=>{__clicks.push((e.target.id||e.target.localName))},true);
window.__ev=[];window.__watch=root=>{for(const t of ['hp-open','hp-close','hp-show','hp-hide','hp-open-change','hp-value-change','hp-change','hp-select','hp-cancel','hp-action'])A.call(root,t,e=>{if(e.target===root||t==='hp-change'||t==='hp-select')__ev.push(root.id+' '+t+(e.detail&&('open' in e.detail||'value' in e.detail)?JSON.stringify('open' in e.detail?e.detail.open:e.detail.value):''))})};
})()`;

export const CSS = `
 html,body{margin:0} body{height:3000px;font:14px/18px sans-serif;position:relative}
 *{box-sizing:border-box}
 #stage{position:absolute;left:20px;top:20px;width:220px} #dest{position:absolute;left:20px;top:760px;width:220px}
 #before{position:absolute;left:600px;top:5px} #out{position:absolute;left:1250px;top:20px;width:120px;height:32px} #out2{position:absolute;left:1250px;top:60px;width:120px;height:32px}
 #outtxt{position:absolute;left:1250px;top:110px;margin:0;width:120px}
 [id$="-c"]{background:#fff;outline:1px solid #888;max-width:none}
 .big{width:700px!important;height:560px!important;max-height:none!important} .small{width:300px!important;height:180px!important}
 .list{width:200px;max-height:none!important} .list:has(#I){overflow:visible!important} .list>*{display:block;min-height:28px} .list>[data-state=hidden]{display:none}
 .body{position:relative;width:100%;height:100%} .body>*{position:absolute;margin:0}
 [id$="-b"]{height:30px;width:200px;display:block} hp-context-menu-trigger{display:block;width:200px;height:30px}
 #O-btn{left:10px;top:10px;width:120px;height:28px} #O-in{left:150px;top:10px;width:120px;height:28px} #slot{left:10px;top:60px;width:200px} #O-txt{left:530px;top:510px;width:150px} #O-last{left:560px;top:10px;width:120px;height:28px}
 #I-btn{left:10px;top:10px;width:100px;height:28px} #I-in{left:130px;top:10px;width:100px;height:28px} #I-txt{left:10px;top:60px;width:150px} #I-last{left:10px;top:120px;width:100px;height:28px}
 #X-btn{left:10px;top:10px} #X-txt{left:10px;top:60px}
 [data-hp-backdrop]{background:rgba(0,0,0,.2)}
`;
// Content of a layer that takes anything. `inner` goes in #slot.
const free = (i, inner) =>
  `<div class=body><button id=${i}-btn>${i} button</button><input id=${i}-in>${inner != null ? `<div id=slot>${inner}</div>` : ""}<p id=${i}-txt>${i} plain text</p><button id=${i}-last>${i} last</button></div>`;
const size = (i) => (i === "O" ? "big" : "small");
const modal = (n, i, inner, { backdrop = true } = {}) =>
  `<hp-${n} id=${i} ${n === "drawer" ? `position=left style="--hp-drawer-width:${i === "O" ? 700 : 300}px"` : ""}><hp-${n}-trigger id=${i}-t><button id=${i}-b>Open ${i}</button></hp-${n}-trigger>${backdrop ? `<hp-${n}-backdrop id=${i}-bd></hp-${n}-backdrop>` : ""}<hp-${n}-content id=${i}-c class=${n === "drawer" ? "" : size(i)}>${free(i, inner).replace("</div>" + "", (m) => m)}${n === "alert-dialog" ? `<hp-alert-dialog-cancel id=${i}-cancel style="position:absolute;left:300px;top:10px;width:80px;height:28px">Cancel</hp-alert-dialog-cancel>`.replace("left:300px", i === "O" ? "left:300px" : "left:180px").replace("top:10px", i === "O" ? "top:10px" : "top:120px") : ""}</hp-${n}-content></hp-${n}>`;
// List items. `inner` (a submenu or a tooltip) goes among the items of a menu.
const items = (n, tag, i, inner) =>
  `<hp-${n}-${tag} id=${i}-1 value=a>Apple</hp-${n}-${tag}>${inner ?? ""}<hp-${n}-${tag} id=${i}-2 value=b>Banana</hp-${n}-${tag}><hp-${n}-${tag} id=${i}-3 value=c>Cherry</hp-${n}-${tag}>`;
export const HTML = {
  dialog: (i, x, o) => modal("dialog", i, x, o),
  "alert-dialog": (i, x, o) => modal("alert-dialog", i, x, o),
  drawer: (i, x, o) => modal("drawer", i, x, o),
  popover: (i, x) =>
    `<hp-popover id=${i}><hp-popover-trigger id=${i}-t><button id=${i}-b>Open ${i}</button></hp-popover-trigger><hp-popover-content id=${i}-c class=${size(i)}>${free(i, x)}</hp-popover-content></hp-popover>`,
  "hover-card": (i, x) =>
    `<hp-hover-card id=${i}><hp-hover-card-trigger id=${i}-t><a href="#h" id=${i}-b>Card ${i}</a></hp-hover-card-trigger><hp-hover-card-content id=${i}-c class=${size(i)}>${free(i, x)}</hp-hover-card-content></hp-hover-card>`,
  tooltip: (i, x, o = {}) =>
    o.item
      ? `<hp-tooltip id=${i} style="position:relative;display:block"><hp-tooltip-trigger id=${i}-t tabindex=-1 style="display:block"><hp-${o.item}-item id=${i}-b value=tip>With tip</hp-${o.item}-item></hp-tooltip-trigger><hp-tooltip-content id=${i}-c style="left:270px;top:0;bottom:auto;width:100px">tip</hp-tooltip-content></hp-tooltip>`
      : `<hp-tooltip id=${i} style="position:relative;display:block"><hp-tooltip-trigger id=${i}-t style="display:block;width:200px">${o.input ? `<input id=${i}-b>` : `<button id=${i}-b>Tip ${i}</button>`}</hp-tooltip-trigger><hp-tooltip-content id=${i}-c style="left:50%;top:38px;bottom:auto;width:120px;height:40px"><span id=${i}-txt>tooltip text</span></hp-tooltip-content></hp-tooltip>`,
  select: (i) =>
    `<hp-select id=${i} placeholder=Pick><hp-select-trigger id=${i}-b><hp-select-value></hp-select-value></hp-select-trigger><hp-select-content id=${i}-c class=list><div id=${i}-txt>Fruits</div>${items("select", "item", i)}</hp-select-content></hp-select>`,
  combobox: (i) =>
    `<hp-combobox id=${i} placeholder=Search><hp-combobox-input id=${i}-t><input type=text id=${i}-b></hp-combobox-input><hp-combobox-content id=${i}-c class=list><div id=${i}-txt>Fruits</div>${items("combobox", "option", i)}</hp-combobox-content></hp-combobox>`,
  "dropdown-menu": (i, x, o = {}) =>
    `<hp-dropdown-menu id=${i} style="position:relative;display:block"><hp-dropdown-menu-trigger id=${i}-b>Menu ${i}</hp-dropdown-menu-trigger><hp-dropdown-menu-content id=${i}-c class=list style="position:absolute"><hp-dropdown-menu-label id=${i}-txt>Actions</hp-dropdown-menu-label>${o.input ? `<input id=${i}-in>` : ""}${items("dropdown-menu", "item", i, x)}</hp-dropdown-menu-content></hp-dropdown-menu>`,
  "context-menu": (i, x, o = {}) =>
    `<hp-context-menu id=${i}><hp-context-menu-trigger id=${i}-t><div id=${i}-b>Right click ${i}</div></hp-context-menu-trigger><hp-context-menu-content id=${i}-c class=list><hp-context-menu-label id=${i}-txt>Actions</hp-context-menu-label>${o.input ? `<input id=${i}-in>` : ""}${items("context-menu", "item", i, x)}</hp-context-menu-content></hp-context-menu>`,
  menubar: (i, x, o = {}) =>
    `<hp-menubar id=${i} aria-label=Main><hp-menubar-menu value=file><hp-menubar-trigger id=${i}-b style="width:80px">File</hp-menubar-trigger><hp-menubar-content id=${i}-c class=list><div role=presentation id=${i}-txt>Actions</div>${o.input ? `<input id=${i}-in>` : ""}${items("menubar", "item", i, x)}</hp-menubar-content></hp-menubar-menu><hp-menubar-menu value=edit><hp-menubar-trigger id=${i}-b2 style="width:80px;height:30px">Edit</hp-menubar-trigger><hp-menubar-content id=${i}-c2 class=list><hp-menubar-item value=undo>Undo</hp-menubar-item></hp-menubar-content></hp-menubar-menu></hp-menubar>`,
  "navigation-menu": (i, x) =>
    `<hp-navigation-menu id=${i} aria-label="Nav ${i}"><hp-navigation-menu-list><hp-navigation-menu-item value=p-${i}><hp-navigation-menu-trigger id=${i}-b>Products ${i}</hp-navigation-menu-trigger><hp-navigation-menu-content id=${i}-c class=${size(i)}>${free(i, x)}</hp-navigation-menu-content></hp-navigation-menu-item></hp-navigation-menu-list></hp-navigation-menu>`,
};
export const API = {
  open: {
    dialog: "r.open()",
    "alert-dialog": "r.open()",
    drawer: "r.show()",
    popover: "r.open()",
    select: "r.openSelect()",
    combobox: "r.openCombobox()",
    "dropdown-menu": "r.openMenu()",
    "context-menu": "r.openMenu()",
    menubar: "r.value='file'",
    "navigation-menu": "r.open('p-'+r.id)",
    "hover-card": "r.open=true",
    tooltip: "r.show()",
  },
  close: {
    dialog: "r.close()",
    "alert-dialog": "r.close()",
    drawer: "r.hide()",
    popover: "r.close()",
    select: "r.close()",
    combobox: "r.close()",
    "dropdown-menu": "r.close()",
    "context-menu": "r.close()",
    menubar: "r.value=''",
    "navigation-menu": "r.close()",
    "hover-card": "r.open=false",
    tooltip: "r.hide()",
  },
};
export const CLOSE_EVENT = {
  drawer: "hp-hide",
  menubar: 'hp-value-change""',
  "hover-card": "hp-open-changefalse",
};
export const closeEvent = (c) => CLOSE_EVENT[c] ?? "hp-close";
export const MODAL = ["dialog", "alert-dialog", "drawer"];

export async function newPage(b, body, comps) {
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message.slice(0, 160)));
  await p.setContent(
    `<!doctype html><html><head><script>${PROBE}</script><style>${baseCss}\n${CSS}</style></head><body><button id=before>before</button><div id=stage>${body}</div><button id=out>Outside</button><button id=out2>Outside 2</button><p id=outtxt>outside text</p><div id=dest></div></body></html>`,
  );
  for (const c of new Set(comps)) await p.addScriptTag({ content: bundle(c) });
  await p.waitForTimeout(120);
  await p.evaluate(() => {
    for (const i of ["O", "I"]) {
      const r = document.getElementById(i);
      if (r) __watch(r);
    }
  });
  p.xy = [700, 3];
  return p;
}
export const wait = (p, ms) => p.waitForTimeout(ms);
const NAME =
  "(e)=>{if(!e)return 'null';const own=e.id||(e.closest&&e.closest('[id]')?e.localName+' in #'+e.closest('[id]').id:e.localName);return own}";
export const hit = (p, [x, y]) => p.evaluate(`(${NAME})(document.elementFromPoint(${x},${y}))`);
export const active = (p) => p.evaluate(`(${NAME})(document.activeElement)`);
export async function center(p, sel) {
  const r = await p.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const b = e.getBoundingClientRect();
    return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height];
  }, sel);
  if (!r) throw Error("no " + sel);
  return r;
}
export async function moveTo(p, [x, y], steps = 6) {
  await p.mouse.move(x, y, { steps });
  p.xy = [x, y];
}
// A press with the mouse as a person does it. Returns what was under the pointer at the press.
export async function press(p, target, { button = "left", fast = false, settle = 300 } = {}) {
  const pt = typeof target === "string" ? (await center(p, target)).slice(0, 2) : target;
  await moveTo(p, pt, fast ? 1 : 6);
  if (!fast) await wait(p, 20);
  const h = await hit(p, pt);
  await p.mouse.down({ button });
  if (!fast) await wait(p, 20);
  await p.mouse.up({ button });
  await wait(p, settle);
  return h;
}
export async function key(p, k, settle = 300) {
  await p.keyboard.press(k);
  await wait(p, settle);
}
export const PAGE = [1340, 850]; // an empty part of the page
export const st = (p, i, c) =>
  p.evaluate(
    ([i, c]) => {
      const r = document.getElementById(i) ?? window.__root,
        k = document.getElementById(i + "-c") ?? r?.querySelector?.("#" + i + "-c");
      if (!r) return { gone: true };
      const flag = {
        dialog: () => r._isOpen,
        "alert-dialog": () => r._isOpen,
        drawer: () => r.isOpen,
        popover: () => r._isOpen,
        select: () => r.open,
        combobox: () => r.open,
        "dropdown-menu": () => r.open,
        "context-menu": () => r.open,
        menubar: () => r.value !== "",
        "navigation-menu": () => r.value !== "",
        "hover-card": () => r.open,
        tooltip: () => r._isVisible,
      }[c]();
      const ds = k?.dataset.state;
      return {
        ds,
        flag: !!flag,
        vis: !!k?.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false }),
        open: ds === "open",
      };
    },
    [i, c],
  );
export const S = (s) =>
  s.gone
    ? "gone"
    : (s.open ? "open" : "closed") +
      (s.flag !== s.open ? `(flag=${s.flag ? "open" : "closed"})` : "") +
      (s.open && !s.vis ? "(hidden)" : "");
export const evs = (p) => p.evaluate(() => __ev.splice(0));
export const count = (ev, i, c) =>
  ev.filter((e) =>
    c === "navigation-menu" ? e.startsWith(i + " hp-close") : e === i + " " + closeEvent(c),
  ).length;
export const inside = (p, i) =>
  p.evaluate((i) => !!document.getElementById(i + "-c")?.contains(document.activeElement), i);
export const lastKey = (p) =>
  p.evaluate(() => {
    const { e, ...r } = __keys.at(-1) ?? {};
    if (e && r.prevented === undefined) r.prevented = e.defaultPrevented;
    return r;
  });

// Opens layer `i` as a user does. mode: click | hover | key. `from` = a focusable element right before the trigger (for key).
export async function userOpen(p, i, c, mode, { from } = {}) {
  const b = "#" + i + "-b";
  mode ??= MODES[c][0];
  if (c === "context-menu") {
    if (mode === "key") {
      await p.evaluate((s) => 0, 0);
    }
    await press(p, b, { button: "right", settle: 350 });
  } else if (mode === "click") await press(p, b, { fast: c === "navigation-menu", settle: 350 });
  else if (mode === "hover") {
    await moveTo(p, (await center(p, b)).slice(0, 2));
    await wait(p, c === "hover-card" ? 1000 : c === "tooltip" ? 600 : 350);
  } else if (mode === "key") {
    if (from) await press(p, from, { settle: 120 });
    await p.keyboard.press(from ? "Tab" : "Tab");
    if (c === "navigation-menu") await p.keyboard.press("Enter");
    await wait(p, c === "hover-card" ? 1000 : 350);
  } else if (mode === "arrow") {
    await p.keyboard.press("ArrowDown");
    await wait(p, 350);
  }
  return await st(p, i, c);
}
export const MODES = {
  dialog: ["click"],
  "alert-dialog": ["click"],
  drawer: ["click"],
  popover: ["click"],
  select: ["click"],
  combobox: ["click"],
  "dropdown-menu": ["click"],
  "context-menu": ["click"],
  menubar: ["click"],
  "navigation-menu": ["click", "hover"],
  "hover-card": ["hover", "key"],
  tooltip: ["hover", "key"],
};
export async function scrollFree(p) {
  const y0 = await p.evaluate(() => {
    scrollTo(0, 0);
    return scrollY;
  });
  await moveTo(p, [1340, 800], 2);
  await p.mouse.wheel(0, 200);
  await wait(p, 350);
  const r = await p.evaluate(() => ({ y: scrollY, o: document.body.style.overflow }));
  await p.evaluate(() => scrollTo(0, 0));
  return { free: r.y > 0 && r.o !== "hidden", ...r };
}
```

## `single.mjs`

```js
// node single.mjs <comp,comp> : rules S1..S12, one fresh page per observation. Writes raw/single-<comp>.jsonl
import * as L from "./lib.mjs";
import fs from "fs";
const { st, S, press, key, wait, active, hit } = L;
const b = await L.launch();
const FREE = (c) => L.CONTAINERS.includes(c);
for (const c of process.argv[2].split(",")) {
  const out = [];
  const isAlert = c === "alert-dialog",
    isModal = L.MODAL.includes(c),
    isHover = c === "hover-card" || c === "tooltip";
  const rec = (rule, result, obs, name = c) => {
    const r = { rule, outer: name, inner: "-", result, obs };
    out.push(r);
    console.log(rule.padEnd(4), name.padEnd(16), result.padEnd(8), obs);
  };
  const mk = async (o = {}) => {
    const p = await L.newPage(b, L.HTML[c]("O", FREE(c) ? null : undefined, o), [c]);
    return p;
  };
  const open = async (p, mode) => {
    const s = await L.userOpen(p, "O", c, mode, { from: mode === "key" ? "#before" : undefined });
    if (!s.open || !s.vis) throw Error(`${c} did not open (${mode}) ${S(s)}`);
    await L.evs(p);
    return s;
  };
  const run = async (rule, f, o) => {
    const p = await mk(o);
    try {
      await f(p);
    } catch (e) {
      rec(rule, "ERROR", e.message.slice(0, 200));
    }
    if (p.errs.length) rec(rule, "PAGEERR", p.errs.join(" ; "));
    await p.close();
  };
  const modes = c === "navigation-menu" ? ["click", "hover"] : L.MODES[c];

  // S1 Escape, focus where it is right after opening
  {
    const obs = [];
    let bad = false;
    for (const m of modes)
      await run("S1", async (p) => {
        await open(p, m);
        const f = await active(p);
        await key(p, "Escape");
        const s = await st(p, "O", c);
        const k = await L.lastKey(p);
        if (s.open) bad = true;
        obs.push(`${m}: focus ${f}, after Escape ${S(s)}, key prevented=${!!k.prevented}`);
      });
    await run("S1", async (p) => {
      await p.focus("#out");
      await p.evaluate((a) => {
        const r = document.getElementById("O");
        eval(a);
      }, L.API.open[c]);
      await wait(p, 400);
      const s0 = await st(p, "O", c),
        f = await active(p);
      await key(p, "Escape");
      const s = await st(p, "O", c);
      if (!s0.open) throw Error("not opened from code");
      if (s.open) bad = true;
      obs.push(`from code: focus ${f}, after Escape ${S(s)}`);
    });
    rec(
      "S1",
      isAlert ? "OPINION" : bad ? "FAIL" : "PASS",
      obs.join(" | ") + (isAlert ? " | documented: Escape never closes it" : ""),
    );
  }
  // S2 IME
  if (c === "select")
    rec(
      "S2",
      "SKIP",
      "no editable element in it: focus is on the trigger, which is not a text field",
    );
  else
    await run(
      "S2",
      async (p) => {
        await open(p, modes[0]);
        const f = c === "combobox" || c === "tooltip" ? "#O-b" : "#O-in";
        await press(p, f);
        const cdp = await p.context().newCDPSession(p);
        const s0 = await st(p, "O", c);
        await cdp.send("Input.imeSetComposition", {
          text: "か",
          selectionStart: 1,
          selectionEnd: 1,
        });
        await wait(p, 120);
        const s1 = await st(p, "O", c);
        const v = await p.inputValue(f === "#O-b" && c === "combobox" ? "#O-b" : f);
        await L.evs(p);
        await cdp.send("Input.dispatchKeyEvent", {
          type: "rawKeyDown",
          key: "Escape",
          code: "Escape",
          windowsVirtualKeyCode: 229,
        });
        await wait(p, 60);
        const s2 = await st(p, "O", c);
        const k = await L.lastKey(p);
        const ev = (await L.evs(p)).join();
        await cdp.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
        await cdp.send("Input.dispatchKeyEvent", {
          type: "keyUp",
          key: "Escape",
          code: "Escape",
          windowsVirtualKeyCode: 27,
        });
        await wait(p, 300);
        const s3 = await st(p, "O", c);
        let after = "-";
        if (s3.open) {
          await key(p, "Escape");
          after = S(await st(p, "O", c));
        }
        const ok = s1.open && s2.open && s3.open;
        rec(
          "S2",
          !s1.open ? "ERROR" : ok ? "PASS" : "FAIL",
          `composing "${v}" ${S(s1)}, keydown isComposing=${k.comp} keyCode=${k.code}, after IME Escape ${S(s2)} [${ev}], after composition end ${S(s3)}, plain Escape then ${after}`,
        );
      },
      { input: true },
    );
  // S3 press on the empty page
  {
    const m = c === "tooltip" ? ["key"] : [modes[0]];
    if (c === "hover-card") m.push("key");
    const obs = [];
    let bad = false;
    for (const mm of m)
      await run("S3", async (p) => {
        await open(p, mm);
        const h = await press(p, L.PAGE, { settle: c === "hover-card" ? 900 : 400 });
        const s = await st(p, "O", c);
        if (isAlert ? !s.open : s.open) bad = true;
        obs.push(`${mm}: press landed on ${h}, then ${S(s)}, focus ${await active(p)}`);
      });
    rec("S3", bad ? "FAIL" : "PASS", obs.join(" | "));
  }
  // S4 press on another control
  if (isModal)
    await run("S4", async (p) => {
      await open(p);
      const h = await press(p, "#out");
      const s = await st(p, "O", c);
      rec(
        "S4",
        "SKIP",
        `the control cannot be pressed: its backdrop is on top (press landed on ${h}, then ${S(s)}, focus ${await active(p)})`,
      );
    });
  else {
    const obs = [];
    let bad = false;
    for (const mm of c === "hover-card" ? ["hover", "key"] : c === "tooltip" ? ["key"] : [modes[0]])
      await run("S4", async (p) => {
        await open(p, mm);
        const h = await press(p, "#out", { settle: c === "hover-card" ? 900 : 400 });
        const s = await st(p, "O", c),
          f = await active(p);
        if (h !== "out") throw Error("missed: " + h);
        if (s.open || f !== "out") bad = true;
        obs.push(`${mm}: ${S(s)}, focus ${f}`);
      });
    rec("S4", bad ? "FAIL" : "PASS", obs.join(" | "));
  }
  // S5 press on plain text inside
  await run("S5", async (p) => {
    await open(p, c === "tooltip" ? "key" : modes[0]);
    const h = await press(p, "#O-txt", {
      settle: c === "hover-card" || c === "navigation-menu" || c === "tooltip" ? 700 : 350,
    });
    const s = await st(p, "O", c),
      f = await active(p);
    let s2 = null;
    if (s.open) {
      await key(p, "Escape");
      s2 = await st(p, "O", c);
    }
    const base = `press landed on ${h}: ${S(s)}, focus ${f}`;
    if (h !== "O-txt" && h !== "O-c") throw Error("missed: " + base);
    if (isAlert)
      rec(
        "S5",
        s.open && f !== "body" ? "PASS" : "FAIL",
        base + `; then Escape: ${S(s2)} (by design)`,
      );
    else if (c === "tooltip")
      rec(
        "S5",
        "OPINION",
        base +
          (s2 ? `; then Escape: ${S(s2)}` : "") +
          " (no interactive content: the press takes the focus from the trigger, and that hides it; hover over the text also hides it)",
      );
    else
      rec("S5", s.open && !s2.open ? "PASS" : "FAIL", base + (s2 ? `; then Escape: ${S(s2)}` : ""));
  });
  // S6 Tab out of the last element
  {
    const obs = [];
    let bad = false,
      op = false;
    const step = async (label, f) =>
      run("S6", async (p) => {
        const w = await f(p);
        const s = await st(p, "O", c),
          a = await active(p),
          ins = await L.inside(p, "O");
        const onT = await p.evaluate(
          () => !!document.getElementById("O").contains(document.activeElement),
        );
        const fail = isModal ? !(s.open && ins) : s.open && !onT;
        if (fail) bad = true;
        obs.push(`${label}: ${w ?? ""}${S(s)}, focus ${a}`);
      });
    if (isModal) {
      await step("Tab on last", async (p) => {
        await open(p);
        await press(p, isAlert ? "#O-last" : "#O-last");
        if (isAlert) {
          await p.focus("#O-cancel");
        }
        const f = await active(p);
        await key(p, "Tab");
        return `from ${f} `;
      });
      await step("Shift+Tab on first", async (p) => {
        await open(p);
        await press(p, "#O-btn");
        await key(p, "Shift+Tab");
        return "from O-btn ";
      });
    } else if (c === "popover") {
      await step("Tab on last", async (p) => {
        await open(p);
        await press(p, "#O-last");
        await key(p, "Tab", 400);
        return "from O-last ";
      });
      await step("keyboard only", async (p) => {
        await p.focus("#before");
        await p.keyboard.press("Tab");
        await key(p, "Enter");
        let t = [];
        for (let i = 0; i < 5; i++) {
          await key(p, "Tab", 80);
          t.push(await active(p));
        }
        await wait(p, 300);
        return t.join(">") + " ";
      });
      await step("Shift+Tab on trigger", async (p) => {
        await open(p);
        await key(p, "Shift+Tab", 400);
        return "";
      });
    } else if (c === "navigation-menu") {
      await step("Tab on last (pointer still over the panel)", async (p) => {
        await open(p);
        await press(p, "#O-last");
        await key(p, "Tab", 500);
        return "from O-last ";
      });
      await step("Tab on last (pointer never used)", async (p) => {
        await p.focus("#before");
        await p.keyboard.press("Tab");
        await key(p, "Enter");
        const s = S(await st(p, "O", c));
        await p.evaluate(() => document.getElementById("O-last").focus());
        await key(p, "Tab", 500);
        return `opened with Enter ${s}, from O-last `;
      });
      await step("Tab on the trigger", async (p) => {
        await p.focus("#before");
        await p.keyboard.press("Tab");
        await key(p, "Enter");
        const s = S(await st(p, "O", c));
        await key(p, "Tab");
        return `opened with Enter ${s}, `;
      });
    } else if (c === "hover-card") {
      await step("keyboard only", async (p) => {
        await open(p, "key");
        let t = [];
        for (let i = 0; i < 4; i++) {
          await key(p, "Tab", 80);
          t.push(await active(p));
        }
        await wait(p, 900);
        return t.join(">") + " ";
      });
    } else {
      await step("Tab", async (p) => {
        await open(p, c === "tooltip" ? "key" : undefined);
        const f = await active(p);
        await key(p, "Tab", 500);
        return `from ${f} `;
      });
      await step("Shift+Tab", async (p) => {
        await open(p, c === "tooltip" ? "key" : undefined);
        await key(p, "Shift+Tab", 500);
        return "";
      });
    }
    rec("S6", bad ? "FAIL" : "PASS", obs.join(" | "));
  }
  // S7 focus back to the opener
  if (isAlert)
    await run("S7", async (p) => {
      await open(p);
      await press(p, "#O-cancel");
      rec(
        "S7",
        "SKIP",
        `Escape does not close it; with Cancel: ${S(await st(p, "O", c))}, focus ${await active(p)}`,
      );
    });
  else {
    const obs = [];
    let bad = false;
    const go = (label, m, pre) =>
      run("S7", async (p) => {
        if (c === "context-menu") await press(p, "#before");
        await open(p, m);
        const w = pre ? await pre(p) : await active(p);
        await key(p, "Escape", 400);
        const f = await active(p);
        const s = await st(p, "O", c);
        const want = c === "context-menu" ? "before" : "O-b";
        const hov = isHover && m === "hover";
        if (s.open || (!hov && f !== want)) bad = true;
        obs.push(`${label}: focus ${w} -> ${f} (${S(s)})`);
      });
    await go("after opening", c === "tooltip" || c === "hover-card" ? "key" : "click");
    if (FREE(c))
      await go("focus inside", c === "hover-card" ? "key" : "click", async (p) => {
        if (c === "hover-card") {
          await key(p, "Tab", 120);
        } else await press(p, "#O-btn");
        return active(p);
      });
    if (c === "navigation-menu")
      await run("S7", async (p) => {
        await press(p, "#out");
        await open(p, "hover");
        const w = await active(p);
        await key(p, "Escape", 400);
        obs.push(
          `(not judged) opened by hover while the focus is on ${w}: focus -> ${await active(p)}`,
        );
      });
    if (["menubar", "dropdown-menu", "context-menu"].includes(c))
      await go("second item", "click", async (p) => {
        await key(p, "ArrowDown", 80);
        await key(p, "ArrowDown", 80);
        return active(p);
      });
    rec("S7", bad ? "FAIL" : "PASS", obs.join(" | "));
  }
  // S8 removed while open
  await run("S8", async (p) => {
    const l0 = await p.evaluate(() => __listeners());
    await open(p, c === "tooltip" ? "key" : undefined);
    const l1 = await p.evaluate(() => __listeners());
    await p.evaluate(() => {
      window.__root = document.getElementById("O");
      __root.remove();
    });
    await wait(p, 400);
    await L.evs(p);
    const l2 = await p.evaluate(() => __listeners());
    const raf0 = await p.evaluate(() => __raf);
    await wait(p, 300);
    const raf = (await p.evaluate(() => __raf)) - raf0;
    await key(p, "Escape", 150);
    const k = await L.lastKey(p);
    await press(p, "#out", { settle: 150 });
    const f1 = await active(p);
    await key(p, "Tab", 100);
    const f2 = await active(p);
    const sc = await L.scrollFree(p);
    const ev = await L.evs(p);
    const diff = (a, b) => {
      const m = [...b];
      for (const x of a) {
        const i = m.indexOf(x);
        if (i >= 0) m.splice(i, 1);
      }
      return m;
    };
    const left = diff(l0, l2);
    const ok = !k.prevented && k.reached && !ev.length && f1 === "out" && f2 === "out2" && sc.free;
    rec(
      "S8",
      ok ? "PASS" : "FAIL",
      `opening added ${diff(l0, l1).join() || "none"}; left after removal: ${left.join() || "none"}; Escape prevented=${!!k.prevented}; events ${ev.join() || "none"}; click on control -> focus ${f1}, Tab -> ${f2}; scroll ${sc.free ? "free" : "LOCKED"}; rAF calls in 300ms: ${raf}`,
    );
  });
  // S9 moved while open
  await run("S9", async (p) => {
    const m = c === "tooltip" || c === "hover-card" ? "hover" : "click";
    await open(p, m);
    await p.evaluate(() => document.getElementById("dest").append(document.getElementById("O")));
    await wait(p, 500);
    const s1 = await st(p, "O", c);
    const ev1 = (await L.evs(p)).join();
    let mid = "";
    const ex = () =>
      p.evaluate(() => {
        const e = document.getElementById("O-b").closest("[aria-expanded]");
        return e ? e.getAttribute("aria-expanded") : null;
      });
    const exp = await ex();
    await L.moveTo(p, L.PAGE, 2);
    await wait(p, isHover || c === "navigation-menu" ? 700 : 50);
    const s1b = await st(p, "O", c);
    if (s1b.open) {
      await key(p, "Escape");
      if (isAlert) await press(p, "#O-cancel");
      let s = await st(p, "O", c);
      if (s.open) {
        mid += `, Escape (focus ${await active(p)}): ${S(s)}`;
        await press(p, L.PAGE);
        s = await st(p, "O", c);
      }
      mid += `, closed again: ${S(s)}`;
      if (s.open) {
        await p.evaluate((a) => {
          const r = document.getElementById("O");
          eval(a);
        }, L.API.close[c]);
        mid += " (needed close() from code)";
      }
    }
    await L.evs(p);
    const s2 = await L.userOpen(p, "O", c, m);
    const ev2 = (await L.evs(p)).join();
    let s3 = "";
    if (!s2.open) {
      if (isHover) {
        await L.moveTo(p, L.PAGE, 2);
        await wait(p, 700);
      }
      const s = await L.userOpen(p, "O", c, m);
      s3 = `, second try: ${S(s)}`;
    }
    rec(
      "S9",
      s2.open && s2.vis && !mid.includes("needed") ? "PASS" : "FAIL",
      `after the move ${S(s1)}, aria-expanded=${exp}, events ${ev1 || "none"}${mid}; one ${m}: ${S(s2)} [${ev2}]${s3}`,
    );
  });
  // S10 disabled while open
  if (!["select", "combobox", "dropdown-menu", "context-menu", "menubar"].includes(c))
    rec(
      "S10",
      "SKIP",
      c === "hover-card"
        ? "no `disabled` property"
        : "the component has no `disabled`, only its trigger",
    );
  else
    await run("S10", async (p) => {
      await open(p);
      await p.evaluate(() => {
        document.getElementById("O").disabled = true;
      });
      await wait(p, 350);
      const s = await st(p, "O", c);
      const ev0 = (await L.evs(p)).join();
      const f = await active(p);
      let act = "-";
      if (s.open) {
        const h = await press(p, "#O-2");
        act = `press on item (${h}): ${S(await st(p, "O", c))} [${(await L.evs(p)).join() || "no event"}] value=${await p.evaluate(() => document.getElementById("O").value ?? null)}`;
        if (c === "menubar")
          act += ' (docs: disabled "impide abrir men\u00fas", nothing about an open one)';
      }
      rec(
        "S10",
        !s.open
          ? "PASS"
          : c === "menubar"
            ? "OPINION"
            : /hp-change|hp-select/.test(act)
              ? "FAIL"
              : "OPINION",
        `${S(s)}, events ${ev0 || "none"}, focus ${f}; ${act}`,
      );
    });
  // S11 opened from an outside button
  await run("S11", async (p) => {
    await p.evaluate((a) => {
      const r = document.getElementById("O");
      document.getElementById("out").addEventListener("click", () => eval(a));
    }, L.API.open[c]);
    await press(p, "#before");
    const h = await press(p, "#out", { settle: c === "hover-card" ? 1200 : 600 });
    const s = await st(p, "O", c);
    rec(
      "S11",
      s.open ? "PASS" : "FAIL",
      `${L.API.open[c].replace("r.", "")}: ${S(s)}, events ${(await L.evs(p)).join() || "none"}, focus ${await active(p)}`,
    );
  });
  // S12 one close event per close
  {
    const ways = {};
    const w = async (name, f, want = 1) =>
      run("S12", async (p) => {
        await f(p);
        await wait(p, isHover || c === "navigation-menu" ? 800 : 350);
        const ev = await L.evs(p);
        const s = await st(p, "O", c);
        ways[name] = [L.count(ev, "O", c), s.open, want];
      });
    const m = c === "tooltip" ? "key" : modes[0];
    if (!isAlert)
      await w("Escape", async (p) => {
        await open(p, m);
        await key(p, "Escape");
      });
    if (!isAlert)
      await w("press outside", async (p) => {
        await open(p, m);
        await press(p, L.PAGE);
      });
    if (!isModal)
      await w("press on a control", async (p) => {
        await open(p, m);
        await press(p, "#out");
      });
    await w(
      "from code",
      async (p) => {
        await open(p, m);
        await p.evaluate((a) => {
          const r = document.getElementById("O");
          eval(a);
        }, L.API.close[c]);
      },
      c === "hover-card" || c === "menubar" ? 0 : 1,
    );
    if (isAlert)
      await w("Cancel", async (p) => {
        await open(p);
        await press(p, "#O-cancel");
      });
    if (["select", "combobox", "dropdown-menu", "context-menu", "menubar"].includes(c))
      await w("item", async (p) => {
        await open(p, m);
        await press(p, "#O-2");
      });
    if (["popover", "select", "dropdown-menu", "menubar", "navigation-menu"].includes(c))
      await w("press on trigger", async (p) => {
        await open(p, m);
        await press(p, "#O-b");
      });
    if (
      [
        "select",
        "combobox",
        "dropdown-menu",
        "context-menu",
        "menubar",
        "popover",
        "navigation-menu",
      ].includes(c)
    )
      await w("Tab", async (p) => {
        await open(p, m);
        await key(p, "Tab");
      });
    const bad = Object.entries(ways).filter(
      ([k, [n, o, want]]) => (!o && n !== want) || (o && n > 0),
    );
    rec(
      "S12",
      bad.length ? "FAIL" : "PASS",
      Object.entries(ways)
        .map(([k, [n, o]]) => `${k}: ${n}${o ? " (stayed open)" : ""}`)
        .join(", ") +
        (c === "hover-card" || c === "menubar" ? " (documented: no event from code)" : ""),
    );
  }
  // Variant: modal without a backdrop
  if (c === "dialog" || c === "drawer") {
    const nb = c + "[no backdrop]";
    const mk2 = () => L.newPage(b, L.HTML[c]("O", null, { backdrop: false }), [c]);
    let p = await mk2();
    await L.userOpen(p, "O", c);
    const h = await press(p, L.PAGE);
    const s = await st(p, "O", c),
      f = await active(p);
    await key(p, "Escape");
    const s2 = await st(p, "O", c);
    rec("S3", s.open ? "OPINION" : "PASS", `press landed on ${h}: ${S(s)}, focus ${f}`, nb);
    rec("S1", s2.open ? "FAIL" : "PASS", `Escape after that press (focus ${f}): ${S(s2)}`, nb);
    await p.close();
    p = await mk2();
    await L.userOpen(p, "O", c);
    const h2 = await press(p, "#out");
    const s3 = await st(p, "O", c),
      f3 = await active(p);
    await key(p, "Escape");
    rec(
      "S4",
      "OPINION",
      `press on a control landed on ${h2}: ${S(s3)}, focus ${f3}; Escape then ${S(await st(p, "O", c))}`,
      nb,
    );
    await p.close();
  }
  fs.writeFileSync(`raw/single-${c}.jsonl`, out.map((x) => JSON.stringify(x)).join("\n") + "\n");
}
await b.close();
```

## `pairs.mjs`

```js
// node pairs.mjs outer:inner,outer:inner ... : rules N1..N6. Appends raw/pairs-<outer>.jsonl
import * as L from "./lib.mjs";
import fs from "fs";
const { st, S, press, key, wait, active, hit } = L;
const b = await L.launch();
const FREE = (c) => L.CONTAINERS.includes(c);
const MENUS = ["dropdown-menu", "context-menu", "menubar"];
for (const pair of process.argv[2].split(",")) {
  const [o, i] = pair.split(":");
  const out = [];
  const oAlert = o === "alert-dialog",
    iAlert = i === "alert-dialog",
    iModal = L.MODAL.includes(i);
  const menu = MENUS.includes(o);
  const rec = (rule, result, obs) => {
    out.push({ rule, outer: o, inner: i, result, obs });
    console.log(rule, (o + " > " + i).padEnd(34), result.padEnd(8), obs);
  };
  const html = L.HTML[o]("O", L.HTML[i]("I", FREE(i) ? null : undefined, menu ? { item: o } : {}));
  const start = async () => {
    const p = await L.newPage(b, html, [o, i]);
    const s = await L.userOpen(p, "O", o);
    if (!s.open || !s.vis) throw Error("outer did not open");
    if (!menu) await press(p, "#O-btn", { settle: 150 });
    return p;
  };
  const openInner = async (p, m) => {
    let s;
    if (m === "arrow") {
      if (o === "menubar") await key(p, "ArrowDown", 100);
      await key(p, "ArrowDown", 400);
      s = await st(p, "I", i);
    } else s = await L.userOpen(p, "I", i, m.split("+")[0], { from: "#O-in" });
    if (m.endsWith("+inside")) {
      if (i === "menubar") await key(p, "ArrowDown", 150);
      else if (m.startsWith("key")) await key(p, "Tab", 120);
      else await press(p, "#I-in", { settle: 150 });
      s = await st(p, "I", i);
    }
    const so = await st(p, "O", o);
    if (!s.open || !s.vis || !so.open || !so.vis)
      throw Error(`not both open (${m}): outer ${S(so)} inner ${S(s)}`);
    const cc = await L.center(p, "#I-c");
    const h = await hit(p, cc.slice(0, 2));
    if (!/^I-|in #I-/.test(h)) throw Error(`inner not hittable: ${h}`);
    await L.evs(p);
    return s;
  };
  const both = async (p) => [await st(p, "O", o), await st(p, "I", i)];
  const lock = (p) => p.evaluate(() => document.body.style.overflow === "hidden");
  const run = async (rule, f) => {
    let p;
    try {
      p = await start();
      await f(p);
    } catch (e) {
      rec(rule, "ERROR", e.message.slice(0, 220));
    }
    if (p?.errs.length) rec(rule, "PAGEERR", p.errs.join(" ; "));
    await p?.close();
  };
  const modes = menu
    ? i === "tooltip"
      ? ["arrow", "hover"]
      : ["click"]
    : ({
        popover: ["click", "click+inside"],
        menubar: ["click", "click+inside"],
        "navigation-menu": ["click", "click+inside", "hover"],
        "hover-card": ["key", "key+inside", "hover"],
        tooltip: ["key", "hover"],
      }[i] ?? ["click"]);
  // N1, N6, N2
  let bad = false,
    bad6 = false,
    n6 = 0,
    n2 = null;
  const o1 = [],
    o6 = [];
  for (const m of modes)
    await run("N1", async (p) => {
      await openInner(p, m);
      const f = await active(p);
      await key(p, "Escape", 450);
      let [so, si] = await both(p);
      const ev = await L.evs(p);
      const ok = so.open && (iAlert ? si.open : !si.open);
      if (!ok) bad = true;
      o1.push(
        `${m}: focus ${f}, Escape -> inner ${S(si)}, outer ${S(so)}${iAlert ? "" : `, inner close events ${L.count(ev, "I", i)}`}`,
      );
      if (!ok) return;
      if (iAlert) {
        await press(p, "#I-cancel");
        [so, si] = await both(p);
        if (si.open) throw Error("Cancel did not close the inner alert-dialog");
      }
      n6++;
      const a = await active(p),
        ins = await L.inside(p, "O");
      if (!ins) bad6 = true;
      o6.push(`${m}: focus ${a}`);
      if (!n2) {
        await key(p, "Escape", i === "tooltip" || o === "hover-card" ? 700 : 450);
        const [s2] = await both(p);
        n2 = oAlert
          ? ["SKIP", `the outer alert-dialog never closes with Escape (documented); it is ${S(s2)}`]
          : [
              s2.open ? "FAIL" : "PASS",
              `${m}: ${iAlert ? "after Cancel, " : ""}focus ${a}, Escape -> outer ${S(s2)}, focus ${await active(p)}`,
            ];
      }
    });
  rec(
    "N1",
    bad ? "FAIL" : "PASS",
    o1.join(" | ") +
      (iAlert
        ? " (the inner alert-dialog keeps itself open by design: judged on the outer one)"
        : ""),
  );
  rec("N2", ...(n2 ?? ["SKIP", "not reachable: in N1 one Escape closed both"]));
  rec(
    "N6",
    n6 ? (bad6 ? "FAIL" : "PASS") : "SKIP",
    n6 ? o6.join(" | ") : "not reachable: in N1 one Escape closed both",
  );
  // Extra observation: the inner one stays open after Tab leaves it (S6). Not judged.
  if (!menu && ["popover", "combobox", "navigation-menu"].includes(i))
    await run("N1x", async (p) => {
      await openInner(p, "click");
      if (i !== "combobox") await press(p, "#I-last", { settle: 120 });
      await key(p, "Tab");
      const f = await active(p);
      const [a0, b0] = await both(p);
      await key(p, "Escape", 450);
      const [so, si] = await both(p);
      rec(
        "N1x",
        "NOTE",
        `Tab out of the inner one: focus ${f}, inner ${S(b0)}, outer ${S(a0)}; Escape -> inner ${S(si)}, outer ${S(so)}`,
      );
    });
  // N3
  await run("N3", async (p) => {
    const m = modes.includes("hover") ? "hover" : "click";
    await openInner(p, m);
    const h = await press(p, "#O-txt", { settle: 900 });
    if (!["O-txt", "I-bd"].includes(h)) throw Error("missed: " + h);
    const [so, si] = await both(p);
    const ok = so.open && (iAlert ? si.open : !si.open);
    rec(
      "N3",
      ok ? "PASS" : "FAIL",
      `${m}: press landed on ${h}: inner ${S(si)}, outer ${S(so)}, inner close events ${L.count(await L.evs(p), "I", i)}, focus ${await active(p)}`,
    );
  });
  // N4
  await run("N4", async (p) => {
    const m = modes.includes("hover") ? "hover" : "click";
    await openInner(p, m);
    const h = await press(p, L.PAGE, { settle: 1200 });
    const [so, si] = await both(p);
    const lk = await lock(p);
    const anyModal = (L.MODAL.includes(o) && so.open) || (iModal && si.open);
    const stuck = lk && !anyModal;
    let r;
    if (iAlert) r = so.open && si.open ? "PASS" : "FAIL";
    else if (si.open || stuck) r = "FAIL";
    else r = so.open === oAlert ? "PASS" : "OPINION";
    rec(
      "N4",
      r,
      `${m}: press landed on ${h}: inner ${S(si)}, outer ${S(so)}, page scroll ${lk ? "locked" : "free"}, focus ${await active(p)}`,
    );
  });
  // N5
  await run("N5", async (p) => {
    const m = modes.includes("hover") ? "hover" : "click";
    await openInner(p, m);
    await p.evaluate((a) => {
      const r = document.getElementById("O");
      eval(a);
    }, L.API.close[o]);
    await wait(p, 150);
    const si0 = await st(p, "I", i);
    await wait(p, 1100);
    const [so, si] = await both(p);
    const ev = await L.evs(p);
    const f5 = await active(p);
    const w = await L.scrollFree(p);
    const si2 = await st(p, "I", i);
    let re = "";
    if (si.open || si.flag) {
      if (si2.open || si2.flag) {
        const s = await L.userOpen(p, "O", o);
        const x = await st(p, "I", i);
        re = `; outer opened again (${S(s)}): inner ${S(x)}${x.open && x.vis ? " and visible" : ""}`;
      } else re = "; a scroll of the page then closed the inner one";
    }
    const late =
      si0.open && !si.open ? " (0.15 s later still open, then closed by its own timer)" : "";
    rec(
      "N5",
      so.open || si.open || si.flag || !w.free ? "FAIL" : "PASS",
      `${m}: ${L.API.close[o]}: outer ${S(so)}, inner ${S(si)}${late}, inner close events ${L.count(ev, "I", i)}, scroll ${w.free ? "free" : "LOCKED"}, focus ${f5}${re}`,
    );
  });
  fs.writeFileSync(`raw/pair_${o}_${i}.jsonl`, out.map((x) => JSON.stringify(x)).join("\n") + "\n");
}
await b.close();
```
