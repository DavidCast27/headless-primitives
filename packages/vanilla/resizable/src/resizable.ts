/**
 * Headless Resizable Primitive
 *
 * Group of panels sharing 100% of its space. The group owns every size; panels hold
 * configuration and handles are the separators between them.
 */
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { HandleAction, ResizeHost } from "./host.js";
import {
  edgePair,
  fitLayout,
  initialLayout,
  joinLayout,
  keepRestore,
  pairRange,
  requestLayout,
  stepPair,
  togglePair,
  type Pair,
  type PairResult,
  type PanelLayout,
} from "./layout.js";
import type { HeadlessResizableHandle } from "./resizable-handle.js";
import type { HeadlessResizablePanel } from "./resizable-panel.js";
import type { ResizableOrientation, ResizeDetail } from "./types.js";

const round = (size: number) => Math.round(size * 1e4) / 1e4;

// A child that is not upgraded yet has no API; it calls refresh() once it is.
const isPanel = (element: Element): element is HeadlessResizablePanel =>
  element.localName === "hp-resizable-panel" && "config" in element;
const isHandle = (element: Element): element is HeadlessResizableHandle =>
  element.localName === "hp-resizable-handle" && "disabled" in element;

function applyAction(pair: Pair, action: HandleAction): PairResult {
  if (action.type === "step") return stepPair(pair, action.delta);
  if (action.type === "edge") return edgePair(pair, action.edge);
  return togglePair(pair);
}

@customElement("hp-resizable")
export class HeadlessResizable extends HeadlessElement implements ResizeHost {
  private _orientation: ResizableOrientation = "horizontal";
  private _layouts = new Map<HeadlessResizablePanel, PanelLayout>(); // in DOM order
  // Written sizes waiting for their panels, with the layouts they will replace.
  private _pending: { sizes: number[]; before: Map<HeadlessResizablePanel, PanelLayout> } | null =
    null;
  private _initial = true; // until sizes are written, the layout follows the defaults
  // Additions are seen when the child connects; removals only here.
  private _observer = new MutationObserver(() => this.refresh());

  @property({ type: String })
  get orientation(): ResizableOrientation {
    return this._orientation;
  }
  set orientation(value: ResizableOrientation | null) {
    this._orientation = value === "vertical" ? "vertical" : "horizontal";
    this._sync();
  }

  /** One percentage per panel, in DOM order. */
  @property({ attribute: false })
  get sizes(): number[] {
    return Array.from(this._layouts.values(), (panel) => round(panel.size));
  }
  set sizes(value: number[]) {
    if (!Array.isArray(value) || !value.every((size) => Number.isFinite(size) && size >= 0)) return;
    this._pending = null;
    this.refresh(); // removals reach the observer late
    const current = this.sizes;
    const unchanged =
      value.length === current.length && value.every((size, index) => size === current[index]);
    if (unchanged) return;
    // While a group is still rendering, its layouts say nothing about the sizes to restore.
    const completed = !this._initial || value.length === current.length;
    const before = completed ? this._layouts : new Map();
    this._pending = { sizes: [...value], before };
    this.refresh();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "resizable");
    this._observer.observe(this, { childList: true });
    this.refresh();
    requestAnimationFrame(() => this.refresh());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer.disconnect();
  }

  /** @internal Recomputes the layout from the current children. */
  refresh() {
    const panels = Array.from(this.children).filter(isPanel);
    const configs = panels.map((panel) => panel.config);
    const known = panels.map((panel) => this._layouts.get(panel) ?? null);

    let layout: PanelLayout[];
    const pending = this._pending;
    if (pending && panels.length > 0 && pending.sizes.length === panels.length) {
      const before = panels.map((panel) => pending.before.get(panel));
      layout = keepRestore(before, requestLayout(pending.sizes, configs));
      this._pending = null;
      this._initial = false;
    } else if (this._initial) {
      layout = initialLayout(configs);
    } else if (known.includes(null)) {
      layout = joinLayout(known, configs);
    } else {
      layout = fitLayout(known as PanelLayout[], configs);
    }

    this._layouts = new Map(panels.map((panel, index) => [panel, layout[index]]));
    this._sync();
  }

  /** @internal User input on a handle. */
  act(handle: HTMLElement, action: HandleAction) {
    this.refresh(); // removals reach the observer late
    const found = this._neighbours(handle);
    if (!found) return;
    if (this._apply(found.panels, applyAction(found.pair, action))) this._emit("resize-end");
  }

  /** Every user-driven change goes through here. False when nothing changes. */
  private _apply(panels: HeadlessResizablePanel[], result: PairResult): boolean {
    if (!result) return false;
    panels.forEach((panel, index) => this._layouts.set(panel, result[index]));
    this._pending = null;
    this._initial = false;
    this._sync();
    this._emit("resize");
    return true;
  }

  private _emit(name: "resize" | "resize-end") {
    // A `resize` handler may have removed or moved a panel; the observer has not run yet.
    if (name === "resize-end") this.refresh();
    const detail: ResizeDetail = { sizes: this.sizes };
    this.emit(name, detail);
  }

  /** The panels a handle sits between, or null without one on each side. */
  private _neighbours(handle: Element) {
    const children = Array.from(this.children);
    const index = children.indexOf(handle);
    const prev = children.slice(0, index).findLast(isPanel);
    const next = children.slice(index + 1).find(isPanel);
    const prevLayout = prev && this._layouts.get(prev);
    const nextLayout = next && this._layouts.get(next);
    if (!prevLayout || !nextLayout) return null;

    const pair: Pair = {
      prev: prevLayout,
      next: nextLayout,
      prevConfig: prev.config,
      nextConfig: next.config,
    };
    return { panels: [prev, next], pair };
  }

  private _sync() {
    this.setAttribute("data-orientation", this._orientation);

    for (const [panel, { size, collapsed }] of this._layouts) {
      if (panel.parentElement !== this) continue; // moved away, not observed yet
      panel.style.setProperty("--hp-resizable-size", String(size));
      panel.setAttribute("data-orientation", this._orientation);
      panel.setAttribute("data-state", collapsed ? "collapsed" : "expanded");
      panel.toggleAttribute("data-empty", round(size) === 0);
    }

    Array.from(this.children)
      .filter(isHandle)
      .forEach((handle) => this._syncHandle(handle));
  }

  private _syncHandle(handle: HeadlessResizableHandle) {
    handle.setAttribute("data-orientation", this._orientation);
    // The bar is perpendicular to the direction the panels are laid out in.
    const bar = this._orientation === "horizontal" ? "vertical" : "horizontal";
    handle.setAttribute("aria-orientation", bar);

    const found = this._neighbours(handle);
    const disabled = handle.disabled || !found;

    handle.toggleAttribute("data-disabled", disabled);
    if (disabled) {
      handle.setAttribute("aria-disabled", "true");
      handle.removeAttribute("tabindex");
    } else {
      handle.removeAttribute("aria-disabled");
      handle.setAttribute("tabindex", "0");
    }

    if (!found) {
      for (const name of ["aria-controls", "aria-valuenow", "aria-valuemin", "aria-valuemax"]) {
        handle.removeAttribute(name);
      }
      return;
    }

    const { min, max } = pairRange(found.pair);
    handle.setAttribute("aria-controls", found.panels.map((panel) => panel.id).join(" "));
    handle.setAttribute("aria-valuenow", String(Math.round(found.pair.prev.size)));
    handle.setAttribute("aria-valuemin", String(Math.round(min)));
    handle.setAttribute("aria-valuemax", String(Math.round(max)));
  }
}
