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
    press(dismissOf(el)!, key);
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(spy).toHaveBeenCalledTimes(1);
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

  it("stays closed when moved in the DOM", () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    dismissOf(el)!.click();
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(el);
    expect(el.getAttribute("data-state")).toBe("closed");
    expect(el.querySelectorAll("hp-callout-dismiss")).toHaveLength(1);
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
    dismissOf(el)!.focus();
    el.append(document.createElement("p"));
    await tick();
    expect(document.activeElement).toBe(dismissOf(el));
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
