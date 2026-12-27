import "@headless-primitives/utils/base.css";
import "./style.css";
import baseStylesUrl from "./hp-base-styles.css?url";

// Primitives registration
import "@headless-primitives/accordion";
import "@headless-primitives/alert-dialog";
import "@headless-primitives/aspect-ratio";
import "@headless-primitives/avatar";
import "@headless-primitives/badge";
import "@headless-primitives/breadcrumb";
import "@headless-primitives/button";
import "@headless-primitives/callout";
import "@headless-primitives/navigation-menu";
import "@headless-primitives/checkbox";
import "@headless-primitives/collapsible";
import "@headless-primitives/color-picker";
import "@headless-primitives/combobox";
import "@headless-primitives/command";
import "@headless-primitives/context-menu";
import "@headless-primitives/carousel";
import "@headless-primitives/dialog";
import "@headless-primitives/dropdown-menu";
import "@headless-primitives/drawer";
import "@headless-primitives/field";
import "@headless-primitives/fieldset";
import "@headless-primitives/hover-card";
import "@headless-primitives/label";
import "@headless-primitives/menubar";
import "@headless-primitives/meter";
import "@headless-primitives/popover";
import "@headless-primitives/progress";
import "@headless-primitives/radio-group";
import "@headless-primitives/resizable";
import "@headless-primitives/select";
import "@headless-primitives/separator";
import "@headless-primitives/skeleton";
import "@headless-primitives/switch";
import "@headless-primitives/tabs";
import "@headless-primitives/toast";
import "@headless-primitives/toggle";
import "@headless-primitives/toggle-group";
import "@headless-primitives/tooltip";
import "@headless-primitives/slider";
import "@headless-primitives/pin-input";
import "@headless-primitives/tree";
import "@headless-primitives/stepper";
import "@headless-primitives/scroll-area";
import "@headless-primitives/tag-group";
import "@headless-primitives/toolbar";
import "@headless-primitives/visually-hidden";

import { Shell } from "./components/Shell";
import { ComponentDemo } from "./types";

// Import modular demos
import { accordionDemo } from "./demos/accordion.demo";
import { alertDialogDemo } from "./demos/alert-dialog.demo";
import { aspectRatioDemo } from "./demos/aspect-ratio.demo";
import { badgeDemo } from "./demos/badge.demo";
import { breadcrumbDemo } from "./demos/breadcrumb.demo";
import { avatarDemo } from "./demos/avatar.demo";
import { buttonDemo } from "./demos/button.demo";
import { calloutDemo } from "./demos/callout.demo";
import { checkboxDemo } from "./demos/checkbox.demo";
import { collapsibleDemo } from "./demos/collapsible.demo";
import { colorPickerDemo } from "./demos/color-picker.demo";
import { comboboxDemo } from "./demos/combobox.demo";
import { commandDemo } from "./demos/command.demo";
import { contextMenuDemo } from "./demos/context-menu.demo";
import { carouselDemo } from "./demos/carousel.demo";
import { dialogDemo } from "./demos/dialog.demo";
import { dropdownMenuDemo } from "./demos/dropdown-menu.demo";
import { drawerDemo } from "./demos/drawer.demo";
import { fieldDemo } from "./demos/field.demo";
import { fieldsetDemo } from "./demos/fieldset.demo";
import { hoverCardDemo } from "./demos/hover-card.demo";
import { labelDemo } from "./demos/label.demo";
import { menubarDemo } from "./demos/menubar.demo";
import { meterDemo } from "./demos/meter.demo";
import { popoverDemo } from "./demos/popover.demo";
import { progressDemo } from "./demos/progress.demo";
import { radioGroupDemo } from "./demos/radio-group.demo";
import { resizableDemo } from "./demos/resizable.demo";
import { selectDemo } from "./demos/select.demo";
import { separatorDemo } from "./demos/separator.demo";
import { skeletonDemo } from "./demos/skeleton.demo";
import { switchDemo } from "./demos/switch.demo";
import { tabsDemo } from "./demos/tabs.demo";
import { toastDemo } from "./demos/toast.demo";
import { toggleDemo } from "./demos/toggle.demo";
import { toggleGroupDemo } from "./demos/toggle-group.demo";
import { tooltipDemo } from "./demos/tooltip.demo";
import { sliderDemo } from "./demos/slider.demo";
import { pinInputDemo } from "./demos/pin-input.demo";
import { treeDemo } from "./demos/tree.demo";
import { stepperDemo } from "./demos/stepper.demo";
import { navigationMenuDemo } from "./demos/navigation-menu.demo";
import { scrollAreaDemo } from "./demos/scroll-area.demo";
import { tagGroupDemo } from "./demos/tag-group.demo";
import { toolbarDemo } from "./demos/toolbar.demo";
import { visuallyHiddenDemo } from "./demos/visually-hidden.demo";

// --- Route Registry ---
const ROUTES: Record<string, ComponentDemo> = {
  accordion: accordionDemo,
  "alert-dialog": alertDialogDemo,
  "aspect-ratio": aspectRatioDemo,
  avatar: avatarDemo,
  badge: badgeDemo,
  breadcrumb: breadcrumbDemo,
  button: buttonDemo,
  callout: calloutDemo,
  checkbox: checkboxDemo,
  collapsible: collapsibleDemo,
  "color-picker": colorPickerDemo,
  combobox: comboboxDemo,
  command: commandDemo,
  "context-menu": contextMenuDemo,
  carousel: carouselDemo,
  dialog: dialogDemo,
  "dropdown-menu": dropdownMenuDemo,
  drawer: drawerDemo,
  field: fieldDemo,
  fieldset: fieldsetDemo,
  "hover-card": hoverCardDemo,
  label: labelDemo,
  menubar: menubarDemo,
  meter: meterDemo,
  popover: popoverDemo,
  progress: progressDemo,
  "radio-group": radioGroupDemo,
  resizable: resizableDemo,
  select: selectDemo,
  separator: separatorDemo,
  skeleton: skeletonDemo,
  switch: switchDemo,
  tabs: tabsDemo,
  toast: toastDemo,
  toggle: toggleDemo,
  "toggle-group": toggleGroupDemo,
  tooltip: tooltipDemo,
  slider: sliderDemo,
  "pin-input": pinInputDemo,
  tree: treeDemo,
  stepper: stepperDemo,
  "navigation-menu": navigationMenuDemo,
  "scroll-area": scrollAreaDemo,
  "tag-group": tagGroupDemo,
  toolbar: toolbarDemo,
  "visually-hidden": visuallyHiddenDemo,
};

function renderRoute(compId: string) {
  const demo = ROUTES[compId];
  if (demo) {
    Shell.render(demo);
  }
}

// --- Initialization ---
const DEFAULT_COMP = "accordion";

function compFromUrl(): string {
  return new URLSearchParams(window.location.search).get("comp") || DEFAULT_COMP;
}

function initApp() {
  const sidebarButtons = document.querySelectorAll<HTMLButtonElement>(".nav-item");
  let currentComp: string | null = null;

  // Renders a demo and marks it in the sidebar. It never touches the history:
  // each caller decides whether the visit is a new entry or not.
  function showRoute(comp: string): boolean {
    const btn = Array.from(sidebarButtons).find((b) => b.getAttribute("data-comp") === comp);
    if (!btn || !ROUTES[comp]) return false;

    // Update UI state
    sidebarButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    // Execute dynamic render
    renderRoute(comp);
    currentComp = comp;
    return true;
  }

  sidebarButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const comp = btn.getAttribute("data-comp");
      // Picking the demo on screen again resets it, but it is not a new visit.
      const isNewVisit = comp !== currentComp;
      if (comp && showRoute(comp) && isNewVisit) {
        // Update URL persistence
        history.pushState({ comp }, "", `?comp=${comp}`);
      }
    });
  });

  // Handle browser back/forward navigation. The entry already exists, so only
  // the view changes. The URL is the source of truth: entries created by a
  // hash link inside a demo have no state.
  window.addEventListener("popstate", () => {
    const comp = compFromUrl();
    if (comp !== currentComp) showRoute(comp);
  });

  // Load initial route from URL or default. The page load is already a history
  // entry, so it is replaced, not pushed, and keeps the rest of its URL.
  const initialComp = compFromUrl();
  if (showRoute(initialComp)) {
    const url = new URL(window.location.href);
    url.searchParams.set("comp", initialComp);
    history.replaceState({ comp: initialComp }, "", url);
  }
}

// --- Styles Toggle (Req 17) ---
function initStylesToggle() {
  const toggleBtn = document.getElementById("styles-toggle") as HTMLButtonElement | null;
  if (!toggleBtn) return;

  let stylesLink: HTMLLinkElement | null = null;
  let enabled = false;

  toggleBtn.addEventListener("click", () => {
    enabled = !enabled;
    toggleBtn.setAttribute("aria-pressed", String(enabled));
    toggleBtn.classList.toggle("active", enabled);

    if (enabled) {
      if (!stylesLink) {
        stylesLink = document.createElement("link");
        stylesLink.id = "hp-base-styles-link";
        stylesLink.rel = "stylesheet";
        stylesLink.href = baseStylesUrl;
        document.head.appendChild(stylesLink);
      } else {
        stylesLink.disabled = false;
      }
    } else {
      if (stylesLink) stylesLink.disabled = true;
    }
  });
}

window.addEventListener("DOMContentLoaded", () => {
  initApp();
  initStylesToggle();
});
