import {
  FIELDSET_SELECTOR,
  HeadlessElement,
  Parts,
  customElement,
  ensureId,
  ownParts,
  setReference,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { syncControls } from "./disabled-controls.js";

const LABELLEDBY = "aria-labelledby";

@customElement("hp-fieldset")
export class HeadlessFieldset extends HeadlessElement {
  private _disabled = false;
  private _previousDisabled = false;
  private _parts = new Parts({
    root: this,
    names: ["hp-fieldset-legend"],
    onChange: () => this._syncLegend(),
  });
  /** The legend that names it now, or null if only the author does. */
  private _legendId: string | null = null;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    // React clears a property with null or undefined.
    this._disabled = Boolean(v);
    this._sync();
  }

  get baseId(): string {
    return `${this.hpId}-fieldset`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "fieldset");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    this._parts.connect();
    this._syncLegend();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._parts.disconnect();
  }

  /** The first legend names the fieldset, unless the author does with `aria-labelledby`. */
  private _syncLegend() {
    const [legend, ...others] = ownParts(this, "hp-fieldset-legend").filter(
      (part) => part.closest(FIELDSET_SELECTOR) === this,
    );
    // Before the first one takes the id that another one had.
    others.forEach(ensureId);
    const id = legend ? this._identify(legend) : null;

    const names = this.getAttribute(LABELLEDBY)?.split(/\s+/) ?? [];
    const place = this._legendId ? names.indexOf(this._legendId) : -1;
    if (place !== -1) {
      // An hp-field around it can have added the id of its label.
      names.splice(place, 1, ...(id ? [id] : []));
      const next = names.join(" ");
      if (!next) this.removeAttribute(LABELLEDBY);
      else if (next !== this.getAttribute(LABELLEDBY)) this.setAttribute(LABELLEDBY, next);
    } else if (!id || !names.includes(id)) {
      // A copy still refers to the legend of the original.
      setReference(this, LABELLEDBY, null);
      if (id && !this.hasAttribute(LABELLEDBY)) this.setAttribute(LABELLEDBY, id);
    }
    this._legendId = id && this.getAttribute(LABELLEDBY)?.split(/\s+/).includes(id) ? id : null;
  }

  private _identify(legend: HTMLElement): string {
    const { id } = legend;
    const generatedId = `${this.baseId}-legend`;
    // ensureId() replaces only an id that was generated for another element, as in a copy.
    if (id !== generatedId && (!id || ensureId(legend) !== id)) legend.id = generatedId;
    return legend.id;
  }

  private _sync() {
    if (this._disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    this.setAttribute("data-state", this._disabled ? "disabled" : "enabled");
    syncControls(this, this._disabled);

    // Emit events only on transition
    if (!this._previousDisabled && this._disabled) {
      this.emit("disable");
    } else if (this._previousDisabled && !this._disabled) {
      this.emit("enable");
    }

    this._previousDisabled = this._disabled;
  }
}
