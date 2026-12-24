import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessSkeleton } from "./skeleton.js";

describe("hp-skeleton", () => {
  let el: HeadlessSkeleton;

  const mount = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector("hp-skeleton") as HeadlessSkeleton;
  };

  const expectLoading = (target: HeadlessSkeleton, loading: boolean) => {
    expect(target.loading).toBe(loading);
    expect(target.getAttribute("loading")).toBe(String(loading));
    expect(target.getAttribute("data-state")).toBe(loading ? "loading" : "loaded");
    expect(target.getAttribute("aria-busy")).toBe(String(loading));
  };

  beforeEach(() => {
    el = mount("<hp-skeleton><button>Save</button></hp-skeleton>");
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("sets data-hp-component", () => {
    expect(el.getAttribute("data-hp-component")).toBe("skeleton");
  });

  it("is loading by default", () => {
    expectLoading(el, true);
  });

  it("keeps its children in the light DOM without inline styles", () => {
    el.loading = false;
    el.loading = true;
    expect(el.querySelector("button")?.textContent).toBe("Save");
    expect(el.hasAttribute("style")).toBe(false);
    expect(el.querySelector("button")?.hasAttribute("style")).toBe(false);
  });

  describe("loading attribute", () => {
    it('treats loading="false" as loaded on initial markup', () => {
      expectLoading(mount('<hp-skeleton loading="false"></hp-skeleton>'), false);
    });

    it('treats loading="true" as loading', () => {
      expectLoading(mount('<hp-skeleton loading="true"></hp-skeleton>'), true);
    });

    it("treats a bare loading attribute as loading", () => {
      const bare = mount("<hp-skeleton loading></hp-skeleton>");
      expect(bare.loading).toBe(true);
      expect(bare.getAttribute("data-state")).toBe("loading");
    });

    it("transitions both ways when the attribute changes", () => {
      el.setAttribute("loading", "false");
      expectLoading(el, false);
      el.setAttribute("loading", "true");
      expectLoading(el, true);
    });

    it("returns to the default when the attribute is removed", () => {
      el.setAttribute("loading", "false");
      el.removeAttribute("loading");
      expectLoading(el, true);
    });
  });

  describe("loading property", () => {
    it("transitions from loading to loaded and back", () => {
      el.loading = false;
      expectLoading(el, false);
      el.loading = true;
      expectLoading(el, true);
    });

    it('treats the string "false" as loaded (framework property binding)', () => {
      el.loading = "false" as unknown as boolean;
      expectLoading(el, false);
    });

    it("applies a value set before the element is connected", () => {
      const detached = document.createElement("hp-skeleton") as HeadlessSkeleton;
      detached.loading = false;
      document.body.appendChild(detached);
      expectLoading(detached, false);
    });

    // In browsers every write re-enters the setter, so an unguarded one never ends.
    it("does not rewrite a loading attribute that is already in sync", () => {
      const write = vi.spyOn(el, "setAttribute");
      el.loading = true;
      expect(write).not.toHaveBeenCalledWith("loading", expect.anything());
      el.loading = false;
      expect(write.mock.calls.filter(([name]) => name === "loading")).toEqual([
        ["loading", "false"],
      ]);
    });

    it("keeps the reflected output after Lit's update cycle", async () => {
      el.loading = false;
      await el.updateComplete;
      expectLoading(el, false);
    });
  });

  it("keeps the loaded state after disconnect and reconnect", () => {
    const target = mount('<hp-skeleton loading="false"></hp-skeleton>');
    target.remove();
    document.body.appendChild(target);
    expectLoading(target, false);
  });

  describe("as hint", () => {
    it("is absent by default", () => {
      expect(el.as).toBeUndefined();
      expect(el.hasAttribute("as")).toBe(false);
    });

    it("reads the initial attribute", () => {
      expect(mount('<hp-skeleton as="circle"></hp-skeleton>').as).toBe("circle");
    });

    it("clears the property when the attribute is removed", () => {
      const target = mount('<hp-skeleton as="rect"></hp-skeleton>');
      target.removeAttribute("as");
      expect(target.as).toBeUndefined();
      expect(target.hasAttribute("as")).toBe(false);
    });

    it("reflects the property and removes the attribute when unset", () => {
      el.as = "text";
      expect(el.getAttribute("as")).toBe("text");
      el.as = undefined;
      expect(el.hasAttribute("as")).toBe(false);
      expect(el.as).toBeUndefined();
    });
  });
});
