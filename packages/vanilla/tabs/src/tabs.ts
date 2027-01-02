import {
  HeadlessElement,
  ListFocus,
  ListNavigation,
  Parts,
  customElement,
  ensureId,
  ownParts,
  reportPart,
  setReference,
  type ListOptions,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/**
 * Value of a tab or panel. The property is ahead of the attribute until Lit reflects
 * it, and an element that is not upgraded yet only has the attribute, or a property that can
 * be a number.
 */
function getItemValue(el: HTMLElement): string {
  return String((el as TabTrigger | TabPanel).value ?? el.getAttribute("value") ?? "");
}

// The root that each connected tab and panel belongs to: the nearest one, so that nested tabs stay
// apart.
const partRoots = new WeakMap<HTMLElement, Tabs>();

/**
 * Tells the root of a tab or panel that its value or its id may have changed. A part has
 * no root here until it connects: while it is upgraded, its attributes arrive one by one
 * before that, and a report with only some of them would unlink it for nothing.
 */
function partChanged(el: HTMLElement) {
  partRoots.get(el)?.["_partChanged"]?.(el);
}

function partConnected(el: HTMLElement) {
  const root = el.closest<Tabs>("hp-tabs");
  if (root) partRoots.set(el, root);
  reportPart(el);
}

function partDisconnected(el: HTMLElement) {
  partRoots.delete(el);
  reportPart(el);
}

/** The property is ahead of the attribute here too. */
function isDisabled(el: HTMLElement): boolean {
  return Boolean((el as TabTrigger).disabled ?? el.hasAttribute("disabled"));
}

/** Enter or Space with nothing else, and that the page has not cancelled. */
function isSelectKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
  return event.key === "Enter" || event.key === " ";
}

/** What a root reads from a tab or panel to link it. */
function partState(part: HTMLElement) {
  return `${getItemValue(part)}\n${part.id}`;
}

/** The first tab or panel with each value, which is the one its partners refer to. */
function byValue(parts: HTMLElement[]) {
  const map = new Map<string, HTMLElement>();
  for (const part of parts) {
    const value = getItemValue(part);
    if (value && !map.has(value)) map.set(value, part);
  }
  return map;
}

@customElement("hp-tabs")
export class Tabs extends HeadlessElement {
  private _value = "";

  // Whether the root chose its tab in this task, with no value. The page can still be filling in
  // the tabs, so the choice follows them until the task ends.
  private _choosing = false;

  // Stored as text, also in the tabs and the panels: a number would stop matching when Lit
  // reflects it and the attribute assigns its text.
  // Setter+_sync pattern (ADR 0011): keep ARIA/state sync in sync without relying on
  // Lit's async update cycle (which happy-dom does not run).
  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    const old = this._value;
    this._value = String(v ?? "");
    this._choosing = false;
    if (this.isConnected) this._sync();
    this.requestUpdate("value", old);
  }

  private _parts = new Parts({
    root: this,
    names: ["hp-tab", "hp-tab-panel"],
    onChange: () => this._sync(),
  });

  private _syncing = false;

  // The state of each tab and panel in the last sync.
  private _synced = new Map<HTMLElement, string>();

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tabs");

    this._parts.connect();
    // Synchronous sync + rAF re-sync (VitePress / SSR-friendly per ADR 0011)
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._parts.disconnect();
  }

  /**
   * A tab or panel got another value or id. Nothing is done for a part that the last sync already
   * saw as it is now, or for an id that the sync itself is writing.
   */
  private _partChanged(part: HTMLElement) {
    if (this._syncing || this._synced.get(part) === partState(part)) return;
    this._sync();
  }

  /**
   * A tab got another `disabled`. It only matters while the root has no value of its own, and
   * disabling a tab that was not chosen changes nothing.
   */
  private _disabledChanged(tab: HTMLElement) {
    if (this._value !== "" && !this._choosing) return;
    if (!isDisabled(tab) || getItemValue(tab) === this._value) this._sync();
  }

  /**
   * With no value, never set or cleared, the first enabled tab is selected. A value that
   * matches no tab stays, for a tab that arrives later.
   */
  private _chooseTab(tabs: HTMLElement[]) {
    if (this._value !== "" && !this._choosing) return;
    const first = tabs.find((tab) => !isDisabled(tab));
    const value = first ? getItemValue(first) : "";
    const old = this._value;
    if (value === old) return;
    this._value = value;
    this.requestUpdate("value", old);
    if (this._choosing) return;
    this._choosing = true;
    queueMicrotask(() => (this._choosing = false));
  }

  private _sync() {
    this._syncing = true;
    try {
      const triggers = ownParts(this, "hp-tab");
      const panels = ownParts(this, "hp-tab-panel");

      this._chooseTab(triggers);

      for (const trigger of triggers) {
        const isSelected = getItemValue(trigger) === this._value;
        trigger.setAttribute("data-state", isSelected ? "selected" : "unselected");
        trigger.setAttribute("aria-selected", String(isSelected));
        // A tab that is in no list, where only the mouse works, still needs its tab stop.
        if (!trigger.closest("hp-tab-list")) {
          trigger.setAttribute("tabindex", isSelected ? "0" : "-1");
        }
      }

      for (const panel of panels) {
        const isSelected = getItemValue(panel) === this._value;
        panel.setAttribute("data-state", isSelected ? "selected" : "unselected");
        panel.setAttribute("aria-hidden", String(!isSelected));
      }

      // Every part has an id, also the ones that nothing refers to.
      for (const part of [...triggers, ...panels]) ensureId(part);

      // Each side names the id that its partner has now, so both references are written
      // again on every sync. A part with no value has no partner.
      const triggerByValue = byValue(triggers);
      const panelByValue = byValue(panels);
      for (const trigger of triggers) {
        setReference(trigger, "aria-controls", panelByValue.get(getItemValue(trigger)));
      }
      for (const panel of panels) {
        setReference(panel, "aria-labelledby", triggerByValue.get(getItemValue(panel)));
      }

      // The tab stop of a list is on the selected tab.
      for (const list of ownParts<TabList>(this, "hp-tab-list")) list["_focus"]?.sync();

      this._synced = new Map([...triggers, ...panels].map((part) => [part, partState(part)]));
    } catch {
      // Defensive: prevent any DOM timing errors from aborting rendering
    } finally {
      this._syncing = false;
    }
  }

  activateByValue(value: string) {
    const oldValue = this._value;
    this.value = value;
    if (oldValue !== this._value) {
      this.emit("change", { value: this._value });
    }
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "value" && old !== next && this.isConnected) {
      // Keep internal state in sync when the attribute is set externally without
      // going through the property setter.
      this._value = next ?? "";
      this._sync();
    }
  }
}

@customElement("hp-tab-list")
export class TabList extends HeadlessElement {
  private _list: ListOptions = {
    root: this,
    items: () => this._tabs,
    // Up and Down too: nothing tells that the tabs are in a column.
    orientation: () => "both",
    isDisabled,
  };
  private _navigation = new ListNavigation(this._list);
  private _focus = new ListFocus({
    list: this._list,
    mode: () => "tab-stop",
    entry: () => {
      const value = this._root?.value;
      const selected = this._tabs.filter((tab) => getItemValue(tab) === value);
      return selected.find((tab) => this._navigation.isUsable(tab)) ?? selected[0];
    },
    itemValue: getItemValue,
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tablist");
    this.setAttribute("data-hp-component", "tab-list");
    this.setAttribute("data-hp-tabs-list", "");
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this._focus.connect();
    this._focus.sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._focus.disconnect();
  }

  private get _root() {
    return this.closest<Tabs>("hp-tabs");
  }

  private get _tabs() {
    return ownParts<TabTrigger>(this, "hp-tab");
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    const current = this._focus.itemOf(event);
    if (!current) return;
    // The focus can be on a tab that is not selected, and a key of a button in the tab is its own.
    const selects = event.target === current && isSelectKey(event) && !isDisabled(current);
    const next = selects ? current : this._navigation.next(event, current);
    if (next === undefined) return;
    event.preventDefault();
    if (next) this._select(next);
  };

  /** Selects the tab and gives it the focus, which is all that a tab with no value gets. */
  private _select(tab: HTMLElement) {
    const value = getItemValue(tab);
    if (value) this._root?.activateByValue(value);
    // The page can render the tabs again in hp-change.
    const rendered = tab.isConnected
      ? tab
      : this._tabs.find((each) => getItemValue(each) === value);
    if (rendered) this._focus.move(rendered);
  }
}

@customElement("hp-tab")
export class TabTrigger extends HeadlessElement {
  private _value = "";
  private _disabled = false;

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = String(v ?? "");
    if (this.isConnected) partChanged(this);
  }

  // Setter+_sync pattern for `disabled` (ADR 0011) — avoids relying on `updated()`.
  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    const old = this._disabled;
    this._disabled = !!v;
    if (this.isConnected) {
      this._sync();
      partRoots.get(this)?.["_disabledChanged"]?.(this);
    }
    this.requestUpdate("disabled", old);
  }

  private _boundHandleClick = this._handleClick.bind(this);

  // The panel names the id of its tab in aria-labelledby.
  static get observedAttributes() {
    return [...super.observedAttributes, "id"];
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tab");
    this.setAttribute("data-hp-component", "tab");
    this.setAttribute("data-hp-tabs-trigger", "");
    this.addEventListener("click", this._boundHandleClick);
    if (!this.hasAttribute("tabindex")) {
      // The list corrects it when all its tabs have connected. Until then the page can already look
      // for what takes the focus, as a dialog that opens does.
      const isSelected = this.closest<Tabs>("hp-tabs")?.value === this._value;
      this.setAttribute("tabindex", isSelected && !isDisabled(this) ? "0" : "-1");
    }
    this._sync();
    requestAnimationFrame(() => this._sync());
    partConnected(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._boundHandleClick);
    partDisconnected(this);
  }

  private _sync() {
    this.setAttribute(
      "aria-disabled",
      this._disabled || this.hasAttribute("disabled") ? "true" : "false",
    );
    // The list would remove it, and a tab that is disabled from the start has "-1".
    if (isDisabled(this) && this.getAttribute("tabindex") === "0") {
      this.setAttribute("tabindex", "-1");
    }
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled" && old !== next && this.isConnected) {
      this._disabled = next !== null;
      this._sync();
    }
    if (name === "id" && old !== next && this.isConnected) partChanged(this);
  }

  private _handleClick() {
    if (this._disabled || this.hasAttribute("disabled")) return;
    const root = this.closest<Tabs>("hp-tabs");
    if (root && this.value && typeof root.activateByValue === "function") {
      root.activateByValue(this.value);
      this.focus();
    }
  }
}

@customElement("hp-tab-panel")
export class TabPanel extends HeadlessElement {
  private _value = "";

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = String(v ?? "");
    if (this.isConnected) partChanged(this);
  }

  // The tab names the id of its panel in aria-controls.
  static get observedAttributes() {
    return [...super.observedAttributes, "id"];
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tabpanel");
    this.setAttribute("data-hp-component", "tab-panel");
    this.setAttribute("data-hp-panel", "");
    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
    }
    partConnected(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    partDisconnected(this);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "id" && old !== next && this.isConnected) partChanged(this);
  }
}
