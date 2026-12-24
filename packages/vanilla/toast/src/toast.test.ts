import { describe, it, expect, vi, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessToast, HeadlessToastContainer } from "./toast.js";

describe("HeadlessToast", () => {
  afterEach(() => {
    document.querySelectorAll("hp-toast").forEach((el) => el.remove());
  });

  it("inicia con data-state='open' al conectarse al DOM", () => {
    const toast = document.createElement("hp-toast") as HeadlessToast;
    document.body.appendChild(toast);
    expect(toast.getAttribute("data-state")).toBe("open");
  });

  it("tiene los atributos ARIA correctos", () => {
    const toast = document.createElement("hp-toast") as HeadlessToast;
    document.body.appendChild(toast);
    expect(toast.getAttribute("role")).toBe("alert");
    expect(toast.getAttribute("aria-live")).toBe("polite");
    expect(toast.getAttribute("aria-atomic")).toBe("true");
    expect(toast.getAttribute("data-hp-component")).toBe("toast");
  });

  it("close() establece data-state='closed' inmediatamente", () => {
    const toast = document.createElement("hp-toast") as HeadlessToast;
    document.body.appendChild(toast);
    toast.close();
    expect(toast.getAttribute("data-state")).toBe("closed");
  });

  it("close() emite hp-dismiss y elimina el elemento del DOM", async () => {
    const toast = document.createElement("hp-toast") as HeadlessToast;
    document.body.appendChild(toast);

    const dismissSpy = vi.fn();
    toast.addEventListener("hp-dismiss", dismissSpy);

    toast.close();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(dismissSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    expect(document.contains(toast)).toBe(false);
  });

  it("no inyecta estilos globales de animación en el documento", () => {
    const toast = document.createElement("hp-toast") as HeadlessToast;
    document.body.appendChild(toast);
    expect(document.querySelector("[data-hp-toast-animations]")).toBeNull();
  });
});

describe("HeadlessToastContainer", () => {
  it("renders with correct data-hp-component attribute", () => {
    const container = document.createElement("hp-toast-container") as HeadlessToastContainer;
    document.body.appendChild(container);

    // Positioning is now handled by CSS (toast.css), not inline styles
    expect(container.getAttribute("data-hp-component")).toBe("toast-container");

    document.body.removeChild(container);
  });

  it("reflects data-position attribute for CSS targeting", () => {
    const container = document.createElement("hp-toast-container") as HeadlessToastContainer;
    container.setAttribute("data-position", "bottom-left");
    document.body.appendChild(container);

    // Positioning is CSS-driven via [data-position] attribute selector in toast.css
    expect(container.getAttribute("data-position")).toBe("bottom-left");

    document.body.removeChild(container);
  });

  it("addToast() creates and appends a new toast", () => {
    const container = document.createElement("hp-toast-container") as HeadlessToastContainer;
    document.body.appendChild(container);

    const toast = container.addToast("Test message");

    expect(toast).toBeDefined();
    expect(toast.textContent).toBe("Test message");
    expect(container.contains(toast)).toBe(true);

    document.body.removeChild(container);
  });

  it("addToast() respects options", () => {
    const container = document.createElement("hp-toast-container") as HeadlessToastContainer;
    document.body.appendChild(container);

    const toast = container.addToast("Test", {
      duration: 500,
      id: "test-toast-1",
    });

    expect(toast.id).toBe("test-toast-1");
    expect(toast.getAttribute("data-duration")).toBe("500");

    document.body.removeChild(container);
  });

  it("clearAll() closes all child toasts", async () => {
    const container = document.createElement("hp-toast-container") as HeadlessToastContainer;
    document.body.appendChild(container);

    container.addToast("Toast 1");
    container.addToast("Toast 2");

    const dismissSpy = vi.fn();
    const toasts = container.querySelectorAll("hp-toast");
    toasts.forEach((toast) => {
      toast.addEventListener("hp-dismiss", dismissSpy);
    });

    container.clearAll();

    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(dismissSpy).toHaveBeenCalled();

    document.body.removeChild(container);
  });
});
