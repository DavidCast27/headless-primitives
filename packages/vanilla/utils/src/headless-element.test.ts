import { html } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { customElement } from "./custom-element.js";
import { HeadlessElement } from "./headless-element.js";

@customElement("hp-test-content")
class TestContent extends HeadlessElement {
  static override properties = { label: { reflect: true } };
  declare label: string;
}

@customElement("hp-test-template")
class TestTemplate extends HeadlessElement {
  protected override render() {
    return html`<span>From the template</span>`;
  }
}

async function mount<T extends HeadlessElement>(tag: string, text: string): Promise<T> {
  const element = document.createElement(tag) as T;
  element.textContent = text;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("HeadlessElement content", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("adds no node to the content of the consumer", async () => {
    const element = await mount<TestContent>("hp-test-content", "Save");

    expect(Array.from(element.childNodes, (node) => node.nodeName)).toEqual(["#text"]);
  });

  // React and Vue write a text child with `textContent`, which removes every other node. The
  // development build of Lit rejects the update of an element that lost the marker of its
  // template that way. Bundlers and test runners select that build outside production.
  it("keeps updating after the consumer replaces the content", async () => {
    const element = await mount<TestContent>("hp-test-content", "Save");

    element.textContent = "Saved";
    element.label = "done";

    await expect(element.updateComplete).resolves.toBe(true);
    expect(element.getAttribute("label")).toBe("done");
    expect(element.textContent).toBe("Saved");
  });

  it("still renders the template of a subclass that defines one", async () => {
    const element = await mount<TestTemplate>("hp-test-template", "");

    expect(element.querySelector("span")?.textContent).toBe("From the template");
  });
});
