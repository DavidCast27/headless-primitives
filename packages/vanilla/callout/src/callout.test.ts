import { describe, it, expect, vi, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessCallout, HeadlessCalloutDismiss } from "./callout.js";

function mount(html: string): HeadlessCallout {
  document.body.innerHTML = html;
  return document.querySelector("hp-callout") as HeadlessCallout;
}

const dismissOf = (el: Element) =>
  el.querySelector("hp-callout-dismiss") as HeadlessCalloutDismiss | null;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Lets MutationObserver callbacks run. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

const press = (el: Element, key: string) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("HeadlessCallout", () => {
  it("sets component, state, severity and live defaults", () => {
    const el = mount("<hp-callout>Message</hp-callout>");
    expect(el.getAttribute("data-hp-component")).toBe("callout");
    expect(el.getAttribute("data-state")).toBe("open");
    expect(el.getAttribute("data-severity")).toBe("info");
    expect(el.getAttribute("role")).toBe("status");
    expect(el.getAttribute("aria-live")).toBe("polite");
  });

  it("reflects severity from attribute and property", () => {
    const el = mount('<hp-callout severity="success">Message</hp-callout>');
    expect(el.getAttribute("data-severity")).toBe("success");
    el.severity = "warning";
    expect(el.getAttribute("data-severity")).toBe("warning");
    el.removeAttribute("severity");
    expect(el.getAttribute("data-severity")).toBe("info");
  });

  it.each(["error", "warning"])("uses role=alert for assertive %s", (severity) => {
    const el = mount(`<hp-callout severity="${severity}" live="assertive">Message</hp-callout>`);
    expect(el.getAttribute("role")).toBe("alert");
    expect(el.getAttribute("aria-live")).toBe("assertive");
  });

  it.each(["info", "success"])("stays polite for assertive %s", (severity) => {
    const el = mount(`<hp-callout severity="${severity}" live="assertive">Message</hp-callout>`);
    expect(el.getAttribute("role")).toBe("status");
    expect(el.getAttribute("aria-live")).toBe("polite");
  });

  it.each(["error", "warning"])("stays polite for %s without assertive", (severity) => {
    const el = mount(`<hp-callout severity="${severity}">Message</hp-callout>`);
    expect(el.getAttribute("role")).toBe("status");
    expect(el.getAttribute("aria-live")).toBe("polite");
  });

  it("removes the live role when live is off, and restores it", () => {
    const el = mount('<hp-callout severity="error" live="off">Message</hp-callout>');
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.getAttribute("aria-live")).toBe("off");
    el.live = "assertive";
    expect(el.getAttribute("role")).toBe("alert");
    expect(el.getAttribute("aria-live")).toBe("assertive");
  });

  /** Sets the role before connecting: happy-dom connects parsed elements before their attributes. */
  function withRole(role: string, attrs: Record<string, string> = {}) {
    const el = document.createElement("hp-callout") as HeadlessCallout;
    for (const [name, value] of Object.entries({ role, ...attrs })) el.setAttribute(name, value);
    document.body.append(el);
    return el;
  }

  it.each(["region", "status"])(
    "keeps a consumer role=%s while live and severity change",
    (role) => {
      const el = withRole(role);
      expect(el.getAttribute("role")).toBe(role);
      el.severity = "error";
      el.live = "assertive";
      expect(el.getAttribute("role")).toBe(role);
      expect(el.getAttribute("aria-live")).toBe("assertive");
      el.live = "off";
      expect(el.getAttribute("role")).toBe(role);
      expect(el.getAttribute("aria-live")).toBe("off");
    },
  );

  it("keeps a consumer role after reconnecting", () => {
    const el = withRole("status");
    el.remove();
    document.body.append(el);
    el.live = "off";
    expect(el.getAttribute("role")).toBe("status");
  });

  it("keeps a consumer role set after connecting", () => {
    const el = mount("<hp-callout>Message</hp-callout>");
    el.setAttribute("role", "note");
    el.live = "off";
    expect(el.getAttribute("role")).toBe("note");
  });

  it("updates its own role in both directions, also after reconnecting", () => {
    const el = mount('<hp-callout severity="error">Message</hp-callout>');
    el.live = "assertive";
    expect(el.getAttribute("role")).toBe("alert");
    el.remove();
    document.body.append(el);
    el.severity = "info";
    expect(el.getAttribute("role")).toBe("status");
  });

  const liveRegion = (el: Element) => [el.getAttribute("role"), el.getAttribute("aria-live")];

  function expectRoleFollowsLive(el: HeadlessCallout) {
    el.severity = "error";
    el.live = "assertive";
    expect(liveRegion(el)).toEqual(["alert", "assertive"]);
    el.live = "off";
    expect(liveRegion(el)).toEqual([null, "off"]);
    el.live = "polite";
    expect(liveRegion(el)).toEqual(["status", "polite"]);
  }

  it("resets the role of a clone that does not inherit the original's properties", () => {
    const original = mount("<hp-callout>Message</hp-callout>");
    original.severity = "error";
    original.live = "assertive";
    const clone = original.cloneNode(true) as HeadlessCallout;
    expect(clone.getAttribute("role")).toBe("alert");
    document.body.append(clone);
    expect(liveRegion(clone)).toEqual(["status", "polite"]);
    expectRoleFollowsLive(clone);
  });

  it("updates the role of a clone whose attributes change before it is added", () => {
    const original = mount("<hp-callout>Message</hp-callout>");
    const clone = original.cloneNode(true) as HeadlessCallout;
    clone.setAttribute("severity", "error");
    clone.setAttribute("live", "assertive");
    document.body.append(clone);
    expect(liveRegion(clone)).toEqual(["alert", "assertive"]);
    expectRoleFollowsLive(clone);
  });

  it.each(["region", "status", "alert"])("keeps a consumer role=%s on a clone", (role) => {
    const clone = withRole(role).cloneNode(true) as HeadlessCallout;
    document.body.append(clone);
    clone.severity = "error";
    clone.live = "assertive";
    expect(clone.getAttribute("role")).toBe(role);
    clone.live = "off";
    expect(clone.getAttribute("role")).toBe(role);
  });

  it("respects a role the consumer changes, even back to one it once set itself", () => {
    const el = mount("<hp-callout>Message</hp-callout>");
    el.setAttribute("role", "note");
    el.severity = "error";
    expect(el.getAttribute("role")).toBe("note");
    el.setAttribute("role", "status");
    el.live = "off";
    expect(el.getAttribute("role")).toBe("status");
  });

  it("does not add a dismiss button unless dismissible", () => {
    const el = mount("<hp-callout>Message</hp-callout>");
    expect(dismissOf(el)).toBeNull();
  });

  it("adds one dismiss button when dismissible and removes it when not", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
    const button = dismissOf(el)!;
    expect(button.getAttribute("role")).toBe("button");
    expect(button.getAttribute("tabindex")).toBe("0");
    expect(button.getAttribute("aria-label")).toBe("Dismiss");

    el.dismissible = false;
    expect(dismissOf(el)).toBeNull();
    el.dismissible = true;
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
  });

  it("keeps the generated button after text added later", async () => {
    const el = mount("<hp-callout dismissible></hp-callout>");
    el.append("Late message");
    await nextFrame();
    expect(el.lastChild).toBe(dismissOf(el));
  });

  it("uses the consumer dismiss button instead of adding one", () => {
    const el = mount(
      '<hp-callout dismissible>Message<hp-callout-dismiss id="own">×</hp-callout-dismiss></hp-callout>',
    );
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
    expect(dismissOf(el)!.id).toBe("own");
    expect(dismissOf(el)!.getAttribute("aria-label")).toBe("Dismiss");
  });

  it("replaces the generated button when the consumer adds one later", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    const own = document.createElement("hp-callout-dismiss");
    own.id = "own";
    el.append(own);
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
    expect(dismissOf(el)!.id).toBe("own");
  });

  it("never overwrites a consumer label", () => {
    const el = mount(
      '<hp-callout dismissible><hp-callout-dismiss aria-label="Cerrar">×</hp-callout-dismiss></hp-callout>',
    );
    expect(dismissOf(el)!.getAttribute("aria-label")).toBe("Cerrar");
  });

  it("keeps visible text as the accessible name", async () => {
    const el = mount(
      "<hp-callout dismissible><hp-callout-dismiss>Got it</hp-callout-dismiss></hp-callout>",
    );
    await tick();
    expect(dismissOf(el)!.hasAttribute("aria-label")).toBe(false);
  });

  it("keeps a consumer label set after connection", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    dismissOf(el)!.setAttribute("aria-label", "Close banner");
    await tick();
    expect(dismissOf(el)!.getAttribute("aria-label")).toBe("Close banner");
  });

  it("respects aria-labelledby", async () => {
    const el = mount(
      '<hp-callout dismissible><hp-callout-dismiss aria-labelledby="x"></hp-callout-dismiss></hp-callout>',
    );
    await tick();
    expect(dismissOf(el)!.hasAttribute("aria-label")).toBe(false);
  });

  it("dismisses on click, emits hp-dismiss once and uses no inline styles", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    const spy = vi.fn();
    el.addEventListener("hp-dismiss", spy);
    dismissOf(el)!.click();
    dismissOf(el)!.click();
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(el.hasAttribute("style")).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it.each(["Enter", " "])("dismisses with the %j key", (key) => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    const spy = vi.fn();
    el.addEventListener("hp-dismiss", spy);
    // A cancelled event returns false: Space must not scroll the page.
    expect(press(dismissOf(el)!, key)).toBe(false);
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("leaves other keys alone", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    expect(press(dismissOf(el)!, "Tab")).toBe(true);
    expect(el.getAttribute("data-state")).toBe("open");
  });

  it("disables a consumer dismiss button when not dismissible", () => {
    const el = mount("<hp-callout><hp-callout-dismiss>×</hp-callout-dismiss></hp-callout>");
    const button = dismissOf(el)!;
    expect(button.getAttribute("data-state")).toBe("closed");
    expect(button.hasAttribute("tabindex")).toBe(false);
    button.click();
    expect(el.getAttribute("data-state")).toBe("open");

    el.dismissible = true;
    expect(button.getAttribute("data-state")).toBe("open");
    expect(button.getAttribute("tabindex")).toBe("0");
  });

  it("only dismisses the closest callout when nested", () => {
    const outer = mount(
      "<hp-callout dismissible><hp-callout dismissible>Inner</hp-callout></hp-callout>",
    );
    const inner = outer.querySelector("hp-callout")!;
    dismissOf(inner)!.click();
    expect(inner.getAttribute("data-state")).toBe("closed");
    expect(outer.getAttribute("data-state")).toBe("open");
  });

  it("gives each nested callout its own dismiss button", async () => {
    const outer = mount(
      "<hp-callout dismissible>Outer<hp-callout dismissible>Inner</hp-callout></hp-callout>",
    );
    await nextFrame();
    await tick();
    const parents = Array.from(
      outer.querySelectorAll("hp-callout-dismiss"),
      (b) => b.parentElement,
    );
    expect(parents).toHaveLength(2);
    expect(parents).toContain(outer);
    expect(parents).toContain(outer.querySelector("hp-callout"));
  });

  it("does not disable the button of a nested callout", async () => {
    const outer = mount("<hp-callout>Outer<hp-callout dismissible>Inner</hp-callout></hp-callout>");
    await nextFrame();
    await tick();
    expect(dismissOf(outer)!.getAttribute("data-state")).toBe("open");
    expect(dismissOf(outer)!.getAttribute("tabindex")).toBe("0");
  });

  it("stays closed when removed and added again", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    dismissOf(el)!.click();
    el.remove();
    document.body.append(el);
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
  });

  it("stops watching its content once removed", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    el.remove();
    el.textContent = "New message";
    await tick();
    expect(dismissOf(el)).toBeNull();
  });

  it("restores the generated button when the content is replaced", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    el.textContent = "New message";
    await tick();
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
    expect(el.lastChild).toBe(dismissOf(el));
    expect(el.textContent).toBe("New message×");
  });

  it("generates a button when the consumer one is removed", async () => {
    const el = mount(
      '<hp-callout dismissible>Message<hp-callout-dismiss id="own">×</hp-callout-dismiss></hp-callout>',
    );
    await nextFrame();
    dismissOf(el)!.remove();
    await tick();
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
    expect(dismissOf(el)!.hasAttribute("data-hp-generated")).toBe(true);
  });

  it("keeps the generated button after content appended after the first frame", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    el.append(document.createElement("p"));
    await tick();
    expect(el.lastChild).toBe(dismissOf(el));
  });

  it("keeps the generated button after a text node filled in later", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    const text = document.createTextNode("");
    el.append(text);
    await tick();
    text.data = "Loaded";
    await tick();
    expect(el.lastChild).toBe(dismissOf(el));
  });

  it("keeps focus on the generated button when it is moved", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    const button = dismissOf(el)!;
    button.focus();
    // Browsers blur a moved element, happy-dom does not, so check the call.
    const focus = vi.spyOn(button, "focus");
    el.append(document.createElement("p"));
    await tick();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button);
  });

  it("does not take focus when the generated button is moved", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    await nextFrame();
    const focus = vi.spyOn(dismissOf(el)!, "focus");
    el.append(document.createElement("p"));
    await tick();
    expect(focus).not.toHaveBeenCalled();
  });

  it("settles after its own DOM changes", async () => {
    const el = mount(
      "<hp-callout dismissible>Outer<hp-callout dismissible>Inner</hp-callout></hp-callout>",
    );
    await nextFrame();
    await tick();
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    observer.observe(el, { childList: true, subtree: true });
    el.append("More");
    await tick();
    await tick();
    observer.disconnect();
    // The appended text, then one removal and one insertion of the outer button.
    expect(records.length).toBeLessThanOrEqual(3);
  });

  it.each(["click", "Enter"])("dismisses by %s after being moved while open", (action) => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    const spy = vi.fn();
    el.addEventListener("hp-dismiss", spy);
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(el);
    if (action === "click") dismissOf(el)!.click();
    else press(dismissOf(el)!, action);
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("can be reopened and dismissed again", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    const spy = vi.fn();
    el.addEventListener("hp-dismiss", spy);
    dismissOf(el)!.click();
    el.setAttribute("data-state", "open");
    dismissOf(el)!.click();
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("reflects the dismissible attribute", async () => {
    const el = mount("<hp-callout>Message</hp-callout>");
    el.dismissible = true;
    await el.updateComplete;
    expect(el.hasAttribute("dismissible")).toBe(true);
    el.dismissible = false;
    await el.updateComplete;
    expect(el.hasAttribute("dismissible")).toBe(false);
  });

  it("identifies the title part", () => {
    const el = mount("<hp-callout><hp-callout-title>Heads up</hp-callout-title></hp-callout>");
    expect(el.querySelector("hp-callout-title")!.getAttribute("data-hp-component")).toBe(
      "callout-title",
    );
  });
});

describe("HeadlessCalloutDismiss accessible name", () => {
  async function dismissWith(content: string, attrs = "") {
    const el = mount(
      `<hp-callout dismissible><hp-callout-dismiss ${attrs}>${content}</hp-callout-dismiss></hp-callout>`,
    );
    await tick();
    return dismissOf(el)!;
  }

  it.each([
    "",
    "×",
    "✕",
    "x",
    '<span aria-hidden="true">close</span>',
    "<span hidden>close</span>",
    '<svg aria-hidden="true"><title>close</title></svg>',
    '<img alt="">',
    "<svg><desc>A diagonal cross</desc></svg>",
    "<svg><metadata>Icon set 2</metadata></svg>",
    "<svg><style>.a { fill: red }</style></svg>",
    "<script>const a = 1;</script>",
  ])("defaults the label when %j gives no name", async (content) => {
    expect((await dismissWith(content)).getAttribute("aria-label")).toBe("Dismiss");
  });

  it.each([
    "Got it",
    "關",
    "7",
    '<img alt="Cerrar">',
    '<span aria-label="Cerrar">×</span>',
    "<svg><title>Cerrar</title></svg>",
    '<span aria-hidden="true">×</span> Close',
  ])("leaves the name to the content %j", async (content) => {
    expect((await dismissWith(content)).hasAttribute("aria-label")).toBe(false);
  });

  it("reads the title of an SVG that also has other metadata", async () => {
    const svg = "<svg><title>Cerrar</title><desc>A cross</desc></svg>";
    expect((await dismissWith(svg)).hasAttribute("aria-label")).toBe(false);
  });

  it.each(['title=""', 'title=" "', 'aria-labelledby=""', 'aria-labelledby=" "'])(
    "defaults the label when %s is blank",
    async (attrs) => {
      expect((await dismissWith("×", attrs)).getAttribute("aria-label")).toBe("Dismiss");
    },
  );

  it("never replaces a consumer title", async () => {
    expect((await dismissWith("×", 'title="Cerrar"')).hasAttribute("aria-label")).toBe(false);
  });

  it("removes the default when text is set after the first frame", async () => {
    const button = await dismissWith("×");
    await nextFrame();
    button.textContent = "Got it";
    await tick();
    expect(button.hasAttribute("aria-label")).toBe(false);
    button.textContent = "×";
    await tick();
    expect(button.getAttribute("aria-label")).toBe("Dismiss");
  });

  it("follows changes to existing text and image alternatives", async () => {
    const button = await dismissWith('×<img alt="">');
    button.querySelector("img")!.setAttribute("alt", "Cerrar");
    await tick();
    expect(button.hasAttribute("aria-label")).toBe(false);
  });

  it("restores the default when a consumer label is removed", async () => {
    const button = await dismissWith("×", 'aria-label="Cerrar"');
    button.removeAttribute("aria-label");
    await tick();
    expect(button.getAttribute("aria-label")).toBe("Dismiss");
  });
});
