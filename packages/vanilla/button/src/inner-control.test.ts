import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";

afterEach(() => (document.body.innerHTML = ""));

function mount() {
  document.body.innerHTML = `
    <hp-button aria-pressed="false" disabled>
      <span id="text">Text</span><input type="checkbox" id="check"><a href="#x" id="link">Link</a>
    </hp-button>`;
  const button = document.querySelector("hp-button") as HTMLElement;
  return { button, get: (id: string) => document.getElementById(id) as HTMLInputElement };
}

describe("a control inside a disabled hp-button", () => {
  it.each(["check", "link"])("hears a click, and does nothing with it: %s", (id) => {
    const { button, get } = mount();
    const control = get(id);
    const heard = vi.fn();
    const around = vi.fn();
    const changes = vi.fn();
    control.addEventListener("click", heard);
    button.addEventListener("hp-change", changes);
    document.body.addEventListener("click", around, { once: true });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    control.dispatchEvent(click);
    expect(heard).toHaveBeenCalledOnce();
    expect(click.defaultPrevented).toBe(true);
    expect(around).not.toHaveBeenCalled();
    expect(changes).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("does nothing with Enter and Space", () => {
    const { get } = mount();
    for (const key of ["Enter", " "]) {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      get("check").dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
  });

  it("is the exception: a click on the text runs no listener of the button", () => {
    const { button, get } = mount();
    const heard = vi.fn();
    button.addEventListener("click", heard);
    get("text").click();
    button.click();
    expect(heard).not.toHaveBeenCalled();
  });
});
