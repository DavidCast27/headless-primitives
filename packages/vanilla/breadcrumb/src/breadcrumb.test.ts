import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type {
  HeadlessBreadcrumb,
  HeadlessBreadcrumbLink,
  HeadlessBreadcrumbPage,
} from "./breadcrumb.js";

describe("Breadcrumb", () => {
  let breadcrumb: HeadlessBreadcrumb;

  beforeEach(() => {
    breadcrumb = document.createElement("hp-breadcrumb") as HeadlessBreadcrumb;
    document.body.appendChild(breadcrumb);
  });

  afterEach(() => {
    breadcrumb.remove();
  });

  it("should have correct data-hp-component attribute", () => {
    expect(breadcrumb.getAttribute("data-hp-component")).toBe("breadcrumb");
  });

  it("should have navigation role by default", () => {
    expect(breadcrumb.getAttribute("role")).toBe("navigation");
  });

  it("should have default aria-label", () => {
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("should update aria-label when property changes", async () => {
    breadcrumb.label = "Custom Label";
    // We use requestAnimationFrame in connectedCallback, and Lit updates are async.
    // In happy-dom with our _sync pattern, it should be sync if we call _sync in setter.
    expect(breadcrumb.getAttribute("aria-label")).toBe("Custom Label");
  });

  it("should sync aria-label synchronously on subsequent property changes (ADR 0011)", () => {
    breadcrumb.label = "First";
    expect(breadcrumb.getAttribute("aria-label")).toBe("First");
    breadcrumb.label = "Second";
    expect(breadcrumb.getAttribute("aria-label")).toBe("Second");
  });
});

// React assigns null or undefined to clear a property, and Vue assigns "".
describe("Breadcrumb label without a value", () => {
  let breadcrumb: HeadlessBreadcrumb;

  beforeEach(() => {
    document.body.innerHTML = '<hp-breadcrumb aria-label="Trail"></hp-breadcrumb>';
    breadcrumb = document.querySelector("hp-breadcrumb") as HeadlessBreadcrumb;
  });

  afterEach(() => {
    breadcrumb.remove();
  });

  it.each([null, undefined, ""])("restores the default label when label is %j", (empty) => {
    expect(breadcrumb.getAttribute("aria-label")).toBe("Trail");
    Object.assign(breadcrumb, { label: empty });
    expect(breadcrumb.label).toBe("Breadcrumb");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it.each([null, undefined, ""])(
    "keeps the default label when label is %j before connecting",
    (empty) => {
      const other = document.createElement("hp-breadcrumb") as HeadlessBreadcrumb;
      Object.assign(other, { label: empty });
      document.body.appendChild(other);
      expect(other.getAttribute("aria-label")).toBe("Breadcrumb");
      other.remove();
    },
  );

  it("restores the default label when aria-label is removed", () => {
    breadcrumb.removeAttribute("aria-label");
    expect(breadcrumb.label).toBe("Breadcrumb");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("writes the default label again when it is removed", () => {
    breadcrumb.label = "Breadcrumb";
    breadcrumb.removeAttribute("aria-label");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("restores the default label the way Vue clears a text property", () => {
    breadcrumb.label = "";
    breadcrumb.removeAttribute("label");
    expect(breadcrumb.label).toBe("Breadcrumb");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("restores the default label when aria-label is emptied", () => {
    breadcrumb.setAttribute("aria-label", "");
    expect(breadcrumb.label).toBe("Breadcrumb");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("writes the default label again when it is emptied", () => {
    breadcrumb.label = "Breadcrumb";
    breadcrumb.setAttribute("aria-label", "");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("writes the default label over an empty aria-label in the markup", () => {
    document.body.innerHTML = '<hp-breadcrumb aria-label=""></hp-breadcrumb>';
    breadcrumb = document.querySelector("hp-breadcrumb") as HeadlessBreadcrumb;
    expect(breadcrumb.label).toBe("Breadcrumb");
    expect(breadcrumb.getAttribute("aria-label")).toBe("Breadcrumb");
  });

  it("takes a new label after it was cleared", () => {
    breadcrumb.label = "";
    breadcrumb.label = "Path";
    expect(breadcrumb.getAttribute("aria-label")).toBe("Path");
    breadcrumb.setAttribute("aria-label", "Route");
    expect(breadcrumb.label).toBe("Route");
  });
});

describe("BreadcrumbLink", () => {
  let link: HeadlessBreadcrumbLink;

  beforeEach(() => {
    link = document.createElement("hp-breadcrumb-link") as HeadlessBreadcrumbLink;
    document.body.appendChild(link);
  });

  afterEach(() => {
    link.remove();
  });

  it("should have role link", () => {
    expect(link.getAttribute("role")).toBe("link");
  });

  it("should have tabindex 0 if href is provided", () => {
    link.href = "/home";
    expect(link.getAttribute("tabindex")).toBe("0");
  });

  it("should not have tabindex if href is missing", () => {
    expect(link.hasAttribute("tabindex")).toBe(false);
  });

  // So that `hp-breadcrumb-link:not([href])` matches it.
  it("has no href attribute when it never had an href", async () => {
    await link.updateComplete;
    await new Promise(requestAnimationFrame);
    expect(link.href).toBe("");
    expect(link.hasAttribute("href")).toBe(false);
  });

  it("writes href as an attribute", async () => {
    link.href = "/home";
    await link.updateComplete;
    expect(link.getAttribute("href")).toBe("/home");
  });

  // React assigns null or undefined to clear a property. The attribute goes too, so that
  // `hp-breadcrumb-link[href]` does not match a link that leads nowhere.
  it.each([null, undefined])("has no href and no tabindex when href is %s", async (empty) => {
    link.href = "/home";
    await link.updateComplete;
    Object.assign(link, { href: empty });
    await link.updateComplete;
    expect(link.href).toBe("");
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.hasAttribute("tabindex")).toBe(false);
  });

  it.each([null, undefined])("removes the href of the markup when href is %s", async (empty) => {
    link.setAttribute("href", "/home");
    await link.updateComplete;
    Object.assign(link, { href: empty });
    await link.updateComplete;
    expect(link.href).toBe("");
    expect(link.hasAttribute("href")).toBe(false);
  });

  it("has no href the way Vue clears a text property", async () => {
    link.href = "/home";
    await link.updateComplete;
    link.href = "";
    link.removeAttribute("href");
    await link.updateComplete;
    expect(link.href).toBe("");
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.hasAttribute("tabindex")).toBe(false);
  });

  it("keeps an empty href attribute when href is an empty string", async () => {
    link.href = "/home";
    await link.updateComplete;
    link.href = "";
    await link.updateComplete;
    expect(link.getAttribute("href")).toBe("");
    expect(link.hasAttribute("tabindex")).toBe(false);
  });

  it("takes a new href after it was cleared", async () => {
    link.href = "/home";
    Object.assign(link, { href: null });
    link.href = "/docs";
    await link.updateComplete;
    expect(link.getAttribute("href")).toBe("/docs");
    expect(link.getAttribute("tabindex")).toBe("0");
  });
});

describe("BreadcrumbPage", () => {
  let page: HeadlessBreadcrumbPage;

  beforeEach(() => {
    page = document.createElement("hp-breadcrumb-page") as HeadlessBreadcrumbPage;
    document.body.appendChild(page);
  });

  afterEach(() => {
    page.remove();
  });

  it("should have aria-current='page'", () => {
    expect(page.getAttribute("aria-current")).toBe("page");
  });
});
