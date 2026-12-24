import { describe, it, expect, vi, afterEach } from "vitest";
import "./index"; // triggers @customElement decorator registration
import type { HeadlessCallout, HeadlessCalloutDismiss } from "./callout";

function mount(html: string): HeadlessCallout {
  document.body.innerHTML = html;
  return document.querySelector("hp-callout") as HeadlessCallout;
}

const dismissOf = (el: Element) =>
  el.querySelector("hp-callout-dismiss") as HeadlessCalloutDismiss | null;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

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
    await nextFrame();
    expect(dismissOf(el)!.hasAttribute("aria-label")).toBe(false);
  });

  it("keeps a consumer label set after connection", async () => {
    const el = mount("<hp-callout dismissible>Message</hp-callout>");
    dismissOf(el)!.setAttribute("aria-label", "Close banner");
    await nextFrame();
    expect(dismissOf(el)!.getAttribute("aria-label")).toBe("Close banner");
  });

  it("respects aria-labelledby", async () => {
    const el = mount(
      '<hp-callout dismissible><hp-callout-dismiss aria-labelledby="x"></hp-callout-dismiss></hp-callout>',
    );
    await nextFrame();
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

  it("identifies the title part", () => {
    const el = mount("<hp-callout><hp-callout-title>Heads up</hp-callout-title></hp-callout>");
    expect(el.querySelector("hp-callout-title")!.getAttribute("data-hp-component")).toBe(
      "callout-title",
    );
  });
});
