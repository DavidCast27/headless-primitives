/**
 * Headless Resizable Primitive
 *
 * Group of panels sharing 100% of its space. The group owns every size; panels hold
 * configuration and handles are the separators between them.
 */
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { isMirrored, type HandleAction, type ResizeHost } from "./host.js";
import {
  dragPair,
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
const sameSizes = (a: number[], b: number[]) =>
  a.length === b.length && a.every((size, index) => size === b[index]);

type Point = { x: number; y: number };

interface Drag {
  handle: Element;
  panels: HeadlessResizablePanel[]; // the two next to the handle when the drag began
  startSizes: number[]; // to know whether the drag changed anything in the end
  origin: Pair; // what the pointer movement is measured from
  from: Point;
  pointer: Point; // last seen
  snapshot: string; // the layout as the drag last saw it
  resized: boolean;
}

// Written sizes waiting for their panels or, once applied, for the group to connect.
interface PendingSizes {
  sizes: number[];
  // The layouts they replace. Null: the initial layout, as configured when they are applied.
  before: Map<HeadlessResizablePanel, PanelLayout> | null;
  applied: boolean;
}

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
  private _pending: PendingSizes | null = null;
  private _initial = true; // the layout follows the defaults, until sizes are written
  private _drag: Drag | null = null;
  // Additions are seen when the child connects; removals only here.
  private _observer = new MutationObserver(() => this.sync());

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
    // Until the group connects its configuration may still change, so a write is kept until then.
    const held = this.isConnected ? null : this._pending;
    const forming = !this.isConnected && (this._initial || held !== null);
    this._pending = null;
    this.refresh(); // removals reach the observer late
    const current = this.sizes;
    if (!forming && sameSizes(value, current)) return;

    let before: PendingSizes["before"] = this._layouts;
    if (held && sameSizes(value, held.sizes)) before = held.before;
    // While a group is still rendering, its layouts say nothing about the sizes to restore.
    else if (this._initial && value.length !== current.length) before = new Map();
    else if (this._initial && forming) before = null;
    this._pending = { sizes: [...value], before, applied: false };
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
    this._releaseDrag(); // silently: a group that leaves or moves reports nothing
  }

  /** @internal Recomputes the layout from the current children. */
  refresh() {
    const panels = Array.from(this.children).filter(isPanel);
    const configs = panels.map((panel) => panel.config);
    const known = panels.map((panel) => this._layouts.get(panel) ?? null);

    // Without a panel to continue from, the group starts over.
    if (known.every((panel) => panel === null)) this._initial = true;

    let layout: PanelLayout[];
    const pending = this._pending;
    const matches = panels.length > 0 && pending?.sizes.length === panels.length;
    if (pending) pending.applied ||= matches;
    // Applied sizes are spent once the group connects or its panels are others.
    if (pending?.applied && (this.isConnected || !matches)) this._pending = null;

    if (pending && matches) {
      const { sizes, before } = pending;
      const replaced = before ? panels.map((panel) => before.get(panel)) : initialLayout(configs);
      layout = keepRestore(replaced, requestLayout(sizes, configs));
      this._initial = false;
    } else if (this._initial) {
      layout = initialLayout(configs);
    } else if (known.includes(null)) {
      layout = joinLayout(known, configs);
    } else {
      layout = fitLayout(known as PanelLayout[], configs);
    }

    const removed = this._drag?.panels.some((panel) => !panels.includes(panel));
    // What the user had dragged to, before the removal redistributes the space.
    const dragged = removed ? this.sizes : undefined;

    this._layouts = new Map(panels.map((panel, index) => [panel, layout[index]]));
    this._sync();

    if (removed) this._finishDrag(dragged);
    else this._followLayout();
  }

  /** @internal A handle or the list of children changed: refits only if the panels did. */
  sync() {
    this._catchUp();
    this._sync();
  }

  /** @internal User input on a handle. */
  act(handle: HTMLElement, action: HandleAction) {
    this._catchUp();
    const found = this._neighbours(handle);
    if (!found) return;
    if (this._apply(found.panels, applyAction(found.pair, action))) this._emit("resize-end");
  }

  /** @internal The primary button went down on a handle. */
  startDrag(handle: HTMLElement, event: PointerEvent): boolean {
    if (this._drag || event.button !== 0) return false;
    this._catchUp();
    const found = this._neighbours(handle);
    if (!found || handle.hasAttribute("data-disabled")) return false;

    const pointer = { x: event.clientX, y: event.clientY };
    this._drag = {
      handle,
      panels: found.panels,
      startSizes: this.sizes,
      origin: found.pair,
      from: pointer,
      pointer,
      snapshot: this._snapshot(),
      resized: false,
    };
    this.toggleAttribute("data-dragging", true);
    handle.toggleAttribute("data-dragging", true);
    return true;
  }

  /** @internal The pointer of the drag moved. */
  moveDrag(event: PointerEvent) {
    this._catchUp(); // may end the drag
    const drag = this._drag;
    if (!drag) return;
    drag.pointer = { x: event.clientX, y: event.clientY };

    const vertical = this._orientation === "vertical";
    const axis = vertical ? "y" : "x";
    const pixels = (drag.pointer[axis] - drag.from[axis]) * (isMirrored(this) ? -1 : 1);
    // Panels that are not rendered leave their share of the space to the others.
    let space = 0;
    let percent = 0;
    for (const [panel, { size }] of this._layouts) {
      const { width, height } = panel.getBoundingClientRect();
      const length = vertical ? height : width;
      if (length <= 0) continue;
      space += length;
      percent += size;
    }
    if (space <= 0) return; // nothing is laid out to measure against

    const { prev, next } = drag.origin;
    // Back where it started, the pointer asks for the origin, even if that breaks a limit.
    const moved = pixels !== 0 && dragPair(drag.origin, prev.size + (pixels * percent) / space);
    const target = moved || [prev, next];
    const unchanged = drag.panels.every((panel, index) => {
      const current = this._layouts.get(panel)!;
      return (
        round(current.size) === round(target[index].size) &&
        current.collapsed === target[index].collapsed
      );
    });
    if (!unchanged) this._apply(drag.panels, [target[0], target[1]], true);
  }

  /** @internal The drag is over: released, cancelled or its handle is gone. */
  endDrag() {
    this._finishDrag();
  }

  // Removals reach the observer late. Refreshing when the panels are the same would refit
  // what the user just did if the limits contradict each other.
  private _catchUp() {
    const panels = Array.from(this.children).filter(isPanel);
    const known = Array.from(this._layouts.keys());
    const stale =
      panels.length !== known.length || panels.some((panel, index) => panel !== known[index]);
    if (stale) this.refresh();
  }

  // `dragged` replaces the current sizes when a removal has already changed them.
  private _finishDrag(dragged?: number[]) {
    const drag = this._releaseDrag();
    if (!drag?.resized || !this.isConnected) return;
    this._catchUp();
    if (!sameSizes(dragged ?? this.sizes, drag.startSizes)) this._emit("resize-end");
  }

  private _releaseDrag(): Drag | null {
    const drag = this._drag;
    this._drag = null;
    this.removeAttribute("data-dragging");
    drag?.handle.removeAttribute("data-dragging");
    return drag;
  }

  private _snapshot(): string {
    return JSON.stringify(
      Array.from(this._layouts, ([panel, { size, collapsed }]) => [
        panel.hpId,
        round(size),
        collapsed,
        panel.config,
      ]),
    );
  }

  // A change the drag did not make moves its origin to the current sizes and pointer.
  private _followLayout() {
    const drag = this._drag;
    if (!drag) return;
    const snapshot = this._snapshot();
    if (snapshot === drag.snapshot) return;

    const [prev, next] = drag.panels;
    drag.snapshot = snapshot;
    drag.from = drag.pointer;
    drag.origin = {
      prev: this._layouts.get(prev)!,
      next: this._layouts.get(next)!,
      prevConfig: prev.config,
      nextConfig: next.config,
    };
  }

  /** Every user-driven change goes through here. False when nothing changes. */
  private _apply(panels: HeadlessResizablePanel[], result: PairResult, byDrag = false): boolean {
    if (!result) return false;
    panels.forEach((panel, index) => this._layouts.set(panel, result[index]));
    this._pending = null;
    this._initial = false;
    this._sync();
    // Settled before the event, whose handler may change the group again.
    if (!byDrag) this._followLayout();
    else if (this._drag) {
      this._drag.snapshot = this._snapshot();
      this._drag.resized = true;
    }
    this._emit("resize");
    return true;
  }

  private _emit(name: "resize" | "resize-end") {
    // A `resize` handler may have removed or moved a panel; the observer has not run yet.
    if (name === "resize-end") this._catchUp();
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
