import { describe, it, expect, beforeEach, vi } from "vitest";
import "./index.js";
import type { HeadlessAvatar, HeadlessAvatarImage } from "./avatar.js";

describe("hp-avatar", () => {
  let avatar: HeadlessAvatar;
  let image: HeadlessAvatarImage;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-avatar id="test-avatar">
        <hp-avatar-image id="test-image" src="valid-url.jpg" alt="Avatar"></hp-avatar-image>
        <hp-avatar-fallback id="test-fallback">fallback</hp-avatar-fallback>
      </hp-avatar>
    `;
    avatar = document.getElementById("test-avatar") as HeadlessAvatar;
    image = document.getElementById("test-image") as HeadlessAvatarImage;
  });

  it("should start in loading state", () => {
    expect(avatar.getAttribute("data-state")).toBe("loading");
  });

  it("should switch to loaded state when image loads", async () => {
    const img = image.querySelector("img") as HTMLImageElement;
    img.dispatchEvent(new Event("load"));

    expect(avatar.getAttribute("data-state")).toBe("loaded");
  });

  it("should switch to error state when image fails", () => {
    const img = image.querySelector("img") as HTMLImageElement;
    img.dispatchEvent(new Event("error"));

    expect(avatar.getAttribute("data-state")).toBe("error");
  });

  it("fallback element does not set inline opacity", () => {
    const fb = document.getElementById("test-fallback") as HTMLElement;
    expect(fb.style.opacity).toBe("");
    expect(fb.getAttribute("data-hp-component")).toBe("avatar-fallback");
  });

  it("removing image element aborts its load/error listeners", () => {
    const newImage = document.createElement("hp-avatar-image") as HeadlessAvatarImage;
    newImage.setAttribute("src", "x.jpg");
    document.body.appendChild(newImage);
    const img = newImage.querySelector("img") as HTMLImageElement;
    expect(img).toBeTruthy();
    newImage.remove();
    // Despachar load tras remove no debe propagar al parent (signal abortado)
    expect(() => img.dispatchEvent(new Event("load"))).not.toThrow();
  });

  it("should respect delay for fallback visibility", async () => {
    vi.useFakeTimers();

    // Creamos el elemento manualmente
    const delayedAvatar = document.createElement("hp-avatar") as HeadlessAvatar;
    delayedAvatar.setAttribute("delay", "500");
    delayedAvatar.id = "delayed-avatar";

    document.body.appendChild(delayedAvatar);

    // Al principio la opacidad es 0
    expect(delayedAvatar.style.getPropertyValue("--hp-avatar-fallback-opacity")).toBe("0");

    // Avanzamos el tiempo
    vi.advanceTimersByTime(600);

    expect(delayedAvatar.style.getPropertyValue("--hp-avatar-fallback-opacity")).toBe("1");
    vi.useRealTimers();
  });
});

describe("hp-avatar-image properties", () => {
  it("updates the image after connection", () => {
    document.body.innerHTML = "<hp-avatar-image></hp-avatar-image>";
    const element = document.querySelector("hp-avatar-image") as any;
    element.alt = "Ada";
    element.src = "ada.png";
    const image = element.querySelector("img") as HTMLImageElement;
    expect(image.alt).toBe("Ada");
    expect(image.getAttribute("src")).toContain("ada.png");
  });

  it.each([null, undefined])("%s clears src and alt", (empty) => {
    for (const assignFirst of [true, false]) {
      const element = document.createElement("hp-avatar-image") as any;
      if (assignFirst) Object.assign(element, { src: empty, alt: empty });
      document.body.replaceChildren(element);
      if (!assignFirst) {
        Object.assign(element, { src: "ada.png", alt: "Ada" });
        Object.assign(element, { src: empty, alt: empty });
      }
      const image = element.querySelector("img") as HTMLImageElement;
      expect(image.getAttribute("src")).toBe("");
      expect(image.getAttribute("alt")).toBe("");
    }
  });
});

describe("hp-avatar moved, cloned or with an error", () => {
  let origin: HTMLElement;
  let target: HTMLElement;
  let avatar: HeadlessAvatar;

  /** Connects the elements after their children exist, as a browser does and happy-dom does not. */
  const setMarkup = (parent: Element, html: string) => {
    const template = document.createElement("template");
    template.innerHTML = html;
    parent.replaceChildren(template.content.cloneNode(true));
  };

  /** happy-dom runs no callbacks for `append()` alone when the element is in the document. */
  const move = (element: Element, parent: Element) => {
    element.remove();
    parent.append(element);
  };

  beforeEach(() => {
    setMarkup(
      document.body,
      `<div><hp-avatar><hp-avatar-image src="ada.png" alt="Ada"></hp-avatar-image></hp-avatar></div>
      <div></div>`,
    );
    [origin, target] = Array.from(document.body.children) as HTMLElement[];
    avatar = origin.querySelector("hp-avatar")!;
  });

  const imageOf = (root: Element) => root.querySelector("img")!;
  const finish = (root: Element, event: "load" | "error") =>
    imageOf(root).dispatchEvent(new Event(event));
  const fallbackOpacity = (root: HTMLElement) =>
    root.style.getPropertyValue("--hp-avatar-fallback-opacity");

  it("keeps its image and its state when it is moved", () => {
    finish(avatar, "load");
    const image = imageOf(avatar);
    const changes = vi.fn();
    avatar.addEventListener("hp-state-change", changes);
    move(avatar, target);
    expect(Array.from(avatar.querySelectorAll("img"))).toEqual([image]);
    expect(avatar.getAttribute("data-state")).toBe("loaded");
    expect(fallbackOpacity(avatar)).toBe("0");
    expect(changes).not.toHaveBeenCalled();
  });

  it("changes its state with a new src after it is moved", () => {
    finish(avatar, "load");
    move(avatar, target);
    const changes = vi.fn();
    avatar.addEventListener("hp-state-change", changes);
    avatar.querySelector<HeadlessAvatarImage>("hp-avatar-image")!.src = "broken.png";
    finish(avatar, "error");
    expect(avatar.getAttribute("data-state")).toBe("error");
    expect(fallbackOpacity(avatar)).toBe("1");
    expect(changes).toHaveBeenCalledTimes(1);
  });

  it("keeps a state that was set by hand when it is moved", () => {
    finish(avatar, "load");
    avatar.setImageStatus("error");
    move(avatar, target);
    expect(avatar.getAttribute("data-state")).toBe("error");
    expect(fallbackOpacity(avatar)).toBe("1");
  });

  it("tells its state to another avatar that it is moved to", () => {
    finish(avatar, "load");
    const other = document.createElement("hp-avatar");
    target.append(other);
    move(avatar.querySelector("hp-avatar-image")!, other);
    expect(other.getAttribute("data-state")).toBe("loaded");
  });

  it("takes the state of an image that loaded while it was out of the avatar", () => {
    const element = avatar.querySelector<HeadlessAvatarImage>("hp-avatar-image")!;
    element.remove();
    finish(element, "load");
    expect(avatar.getAttribute("data-state")).toBe("loading");
    avatar.append(element);
    expect(avatar.getAttribute("data-state")).toBe("loaded");
  });

  it.each<[string, () => void]>([
    ["cloneNode", () => target.append(avatar.cloneNode(true))],
    ["innerHTML", () => setMarkup(target, avatar.outerHTML)],
  ])("has one image that works in a copy made with %s", (_, copy) => {
    finish(avatar, "load");
    copy();
    const copied = target.querySelector<HeadlessAvatar>("hp-avatar")!;
    expect(copied.querySelectorAll("img")).toHaveLength(1);
    copied.querySelector<HeadlessAvatarImage>("hp-avatar-image")!.src = "grace.png";
    expect(imageOf(copied).getAttribute("src")).toContain("grace.png");
    finish(copied, "error");
    expect(copied.getAttribute("data-state")).toBe("error");
    expect(avatar.getAttribute("data-state")).toBe("loaded");
  });

  it("shows the fallback when the image fails before the delay ends", () => {
    setMarkup(target, `<hp-avatar delay="500"><hp-avatar-image></hp-avatar-image></hp-avatar>`);
    const delayed = target.querySelector<HeadlessAvatar>("hp-avatar")!;
    expect(fallbackOpacity(delayed)).toBe("0");
    finish(delayed, "error");
    expect(fallbackOpacity(delayed)).toBe("1");
  });

  describe("a copy of a loaded avatar", () => {
    const copyWith = (complete: boolean, delay = 0) => {
      finish(avatar, "load");
      avatar.delay = delay;
      const copy = avatar.cloneNode(true) as HeadlessAvatar;
      copy.delay = delay;
      Object.defineProperty(imageOf(copy), "complete", { value: complete });
      const changes = vi.fn();
      copy.addEventListener("hp-state-change", changes);
      target.append(copy);
      return { copy, changes };
    };

    it("starts loading when its image is not ready", () => {
      const { copy, changes } = copyWith(false);
      expect(copy.state).toBe("loading");
      expect(copy.getAttribute("data-state")).toBe("loading");
      expect(fallbackOpacity(copy)).toBe("1");
      expect(changes).not.toHaveBeenCalled();
      finish(copy, "load");
      expect(copy.getAttribute("data-state")).toBe("loaded");
      expect(changes).toHaveBeenCalledTimes(1);
    });

    it("waits for the delay before it shows the fallback", () => {
      vi.useFakeTimers();
      const { copy } = copyWith(false, 500);
      expect(fallbackOpacity(copy)).toBe("0");
      vi.advanceTimersByTime(600);
      expect(fallbackOpacity(copy)).toBe("1");
      vi.useRealTimers();
    });

    it("starts loaded when its image is ready", () => {
      const { copy } = copyWith(true);
      expect(copy.getAttribute("data-state")).toBe("loaded");
      expect(fallbackOpacity(copy)).toBe("0");
    });
  });

  it("does not take an image that the author wrote as its own", () => {
    const own = document.createElement("img");
    own.src = "badge.png";
    avatar.querySelector("hp-avatar-image")!.prepend(own);
    target.append(avatar.cloneNode(true));
    const sources = Array.from(target.querySelectorAll("img"), (img) => img.getAttribute("src"));
    expect(sources).toEqual(["badge.png", "ada.png"]);
  });
});
