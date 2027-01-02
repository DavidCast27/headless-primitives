import { afterEach, describe, expect, it } from "vitest";
import { isFromInnerControl } from "./inner-control.js";

afterEach(() => (document.body.innerHTML = ""));

/** What the host answers for a click on `#target`. */
function clickIn(content: string) {
  document.body.innerHTML = `<div id="around" tabindex="0"><div id="host" tabindex="0">${content}</div></div>`;
  const host = document.getElementById("host")!;
  let answer: boolean | undefined;
  host.addEventListener("click", (event) => (answer = isFromInnerControl(event, host)));
  const target = document.getElementById("target") ?? host;
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
  return answer;
}

describe("isFromInnerControl", () => {
  it.each([
    `<input type="checkbox" id="target">`,
    `<label id="target">Text</label>`,
    `<hp-label id="target">Text</hp-label>`,
    `<a href="#x"><span id="target">Text</span></a>`,
    `<button type="button"><svg id="target"></svg></button>`,
    `<span tabindex="-1" id="target">Text</span>`,
    `<div contenteditable="true" id="target">Text</div>`,
    `<details><summary id="target">Text</summary></details>`,
  ])("is true for %s", (content) => expect(clickIn(content)).toBe(true));

  it.each([
    ["the element itself", "Text"],
    ["its text", `<span id="target">Text</span>`],
    ["an anchor that is no link", `<a id="target">Text</a>`],
    ["what cannot be edited", `<b contenteditable="false" id="target">Text</b>`],
  ])("is false for %s", (_, content) => expect(clickIn(content)).toBe(false));

  it("finds the control in a shadow root", () => {
    document.body.innerHTML = `<div id="host"><div id="wrapper"></div></div>`;
    const root = document.getElementById("wrapper")!.attachShadow({ mode: "open" });
    root.innerHTML = `<button type="button">Text</button>`;
    const host = document.getElementById("host")!;
    let answer: boolean | undefined;
    host.addEventListener("click", (event) => (answer = isFromInnerControl(event, host)));
    root.querySelector("button")!.click();
    expect(answer).toBe(true);
  });
});
