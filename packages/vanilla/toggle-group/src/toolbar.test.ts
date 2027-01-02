import { describe, it, expect, afterEach } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";

// The group looks at its toggles two frames after it connects, and corrects the tab stop one later
const settle = async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
};
const TOGGLES = ["a", "b", "c"].map((v) => `<hp-toggle value="${v}">${v}</hp-toggle>`).join("");
const stops = () => Array.from(document.querySelectorAll("[tabindex='0']"), (el) => el.textContent);

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-toggle-group in hp-toolbar", () => {
  it("can be reached when nothing is pressed", async () => {
    document.body.innerHTML = `<hp-toolbar><hp-toggle-group>${TOGGLES}</hp-toggle-group></hp-toolbar>`;
    await settle();
    expect(stops()).toEqual(["a"]);
  });

  it("is entered through its pressed toggle", async () => {
    document.body.innerHTML = `<hp-toolbar><hp-toggle-group value="b">${TOGGLES}</hp-toggle-group></hp-toolbar>`;
    await settle();
    expect(stops()).toEqual(["b"]);
  });
});
