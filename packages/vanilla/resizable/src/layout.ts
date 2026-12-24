export interface PanelConfig {
  min: number;
  max: number;
  collapsedSize: number | null; // null: the panel cannot collapse
  defaultSize: number | null;
}

export interface PanelLayout {
  size: number;
  collapsed: boolean;
  restore: number | null; // last expanded size
}

export interface Pair {
  prev: PanelLayout;
  next: PanelLayout;
  prevConfig: PanelConfig;
  nextConfig: PanelConfig;
}

export type PairResult = [PanelLayout, PanelLayout] | null; // null: nothing changes

type Side = "prev" | "next";

// Absorbs floating point noise, so an unchanged layout never looks changed.
const EPSILON = 1e-6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const percentage = (value: number, fallback: number) =>
  Number.isFinite(value) ? clamp(value, 0, 100) : fallback;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// Values that are all zero scale as equals.
function scaleTo(values: number[], total: number): number[] {
  const current = sum(values);
  return values.map((value) => (current > 0 ? (value * total) / current : total / values.length));
}

export function createConfig(raw: {
  minSize: number;
  maxSize: number;
  collapsible: boolean;
  collapsedSize: number;
  defaultSize: number | null;
}): PanelConfig {
  const min = percentage(raw.minSize, 0);
  const collapsedSize = percentage(raw.collapsedSize, 0);
  return {
    min,
    max: Math.max(min, percentage(raw.maxSize, 100)),
    collapsedSize: raw.collapsible && collapsedSize < min ? collapsedSize : null,
    defaultSize:
      raw.defaultSize !== null && Number.isFinite(raw.defaultSize)
        ? clamp(raw.defaultSize, 0, 100)
        : null,
  };
}

function requestPanel(size: number, config: PanelConfig): PanelLayout {
  const requested = percentage(size, 0);
  const { collapsedSize, min } = config;
  const collapsed = collapsedSize !== null && requested < (collapsedSize + min) / 2;
  return { size: collapsed ? collapsedSize : requested, collapsed, restore: null };
}

export function initialLayout(configs: PanelConfig[]): PanelLayout[] {
  const taken = sum(configs.map((config) => config.defaultSize ?? 0));
  const missing = configs.filter((config) => config.defaultSize === null).length;
  const share = Math.max(0, 100 - taken) / missing;
  return requestLayout(
    configs.map((config) => config.defaultSize ?? share),
    configs,
  );
}

export function requestLayout(sizes: number[], configs: PanelConfig[]): PanelLayout[] {
  return fitLayout(
    configs.map((config, index) => requestPanel(sizes[index], config)),
    configs,
  );
}

const canStayCollapsed = (panel: PanelLayout, config: PanelConfig) =>
  panel.collapsed && config.collapsedSize !== null;

export function joinLayout(known: (PanelLayout | null)[], configs: PanelConfig[]): PanelLayout[] {
  const layout = configs.map((config, index) => {
    const panel = known[index];
    if (!panel) return requestPanel(config.defaultSize ?? 100 / configs.length, config);
    return { ...panel, collapsed: canStayCollapsed(panel, config) };
  });

  const scalable = layout.flatMap((panel, index) =>
    known[index] && !panel.collapsed ? [index] : [],
  );
  const fixed = sum(layout.map((panel, index) => (scalable.includes(index) ? 0 : panel.size)));
  scaleTo(
    scalable.map((index) => layout[index].size),
    Math.max(0, 100 - fixed),
  ).forEach((size, position) => {
    layout[scalable[position]].size = size;
  });

  return fitLayout(layout, configs);
}

// Written sizes carry no history: a panel they leave collapsed remembers the size it had before.
export function keepRestore(
  before: (PanelLayout | undefined)[],
  after: PanelLayout[],
): PanelLayout[] {
  return after.map((panel, index) => {
    const previous = before[index];
    if (!panel.collapsed || !previous) return panel;
    return { ...panel, restore: previous.collapsed ? previous.restore : previous.size };
  });
}

// The CSS flexbox "resolve flexible lengths" loop: scale, clamp, freeze the violators, repeat.
function distribute(bases: number[], configs: PanelConfig[], space: number): number[] {
  const result = bases.map(() => 0);
  let unfrozen = bases.map((_, index) => index);
  let remaining = space;

  while (unfrozen.length > 0) {
    const scaled = scaleTo(
      unfrozen.map((index) => bases[index]),
      remaining,
    );
    const clamped = unfrozen.map((index, position) =>
      clamp(scaled[position], configs[index].min, configs[index].max),
    );
    unfrozen.forEach((index, position) => {
      result[index] = clamped[position];
    });

    const violation = sum(clamped) - sum(scaled);
    if (Math.abs(violation) < EPSILON) break;

    unfrozen = unfrozen.filter((_, position) => {
      const difference = clamped[position] - scaled[position];
      const frozen = violation > 0 ? difference > 0 : difference < 0;
      if (frozen) remaining -= clamped[position];
      return !frozen;
    });
  }

  return result;
}

export function fitLayout(layout: PanelLayout[], configs: PanelConfig[]): PanelLayout[] {
  const fitted = layout.map((panel, index) => {
    const config = configs[index];
    const collapsed = canStayCollapsed(panel, config);
    return { ...panel, collapsed, size: collapsed ? config.collapsedSize! : panel.size };
  });
  if (fitted.length === 0) return fitted;
  if (fitted.every((panel) => panel.collapsed)) fitted[fitted.length - 1].collapsed = false;

  const expanded = fitted.flatMap((panel, index) => (panel.collapsed ? [] : [index]));
  const space = 100 - sum(fitted.map((panel) => (panel.collapsed ? panel.size : 0)));
  const expandedConfigs = expanded.map((index) => configs[index]);
  let sizes = distribute(
    expanded.map((index) => fitted[index].size),
    expandedConfigs,
    space,
  );
  // Adding up to 100 wins over the limits.
  if (Math.abs(sum(sizes) - space) >= EPSILON) sizes = scaleTo(sizes, Math.max(0, space));
  expanded.forEach((index, position) => {
    fitted[index].size = sizes[position];
  });

  // Only reachable when the collapsed sizes alone exceed 100.
  if (space < 0) {
    scaleTo(
      fitted.map((panel) => panel.size),
      100,
    ).forEach((size, index) => {
      fitted[index].size = size;
    });
  }

  return fitted;
}

const configOf = (pair: Pair, side: Side) => (side === "prev" ? pair.prevConfig : pair.nextConfig);

// Sizes of prev that keep both panels expanded and within their limits.
function expandedRange({ prev, next, prevConfig, nextConfig }: Pair) {
  const total = prev.size + next.size;
  const min = Math.max(prevConfig.min, total - nextConfig.max);
  const max = Math.min(prevConfig.max, total - nextConfig.min);
  return min > max + EPSILON ? null : { min, max: Math.max(min, max) };
}

// Size of prev when `side` is collapsed, or null when the other panel cannot take the space.
function collapsedPosition(pair: Pair, side: Side): number | null {
  const config = configOf(pair, side);
  const other = configOf(pair, side === "prev" ? "next" : "prev");
  if (config.collapsedSize === null) return null;

  const total = pair.prev.size + pair.next.size;
  const rest = total - config.collapsedSize;
  if (rest < other.min - EPSILON || rest > other.max + EPSILON) return null;
  return side === "prev" ? config.collapsedSize : rest;
}

function movePair(pair: Pair, size: number, collapsedSide: Side | null = null): PairResult {
  const total = pair.prev.size + pair.next.size;
  const move = (side: Side, newSize: number): PanelLayout => {
    const panel = pair[side];
    const collapsed = side === collapsedSide;
    const restore = collapsed && !panel.collapsed ? panel.size : panel.restore;
    return { size: newSize, collapsed, restore };
  };
  const result: [PanelLayout, PanelLayout] = [move("prev", size), move("next", total - size)];

  const unchanged =
    Math.abs(size - pair.prev.size) < EPSILON &&
    result[0].collapsed === pair.prev.collapsed &&
    result[1].collapsed === pair.next.collapsed;
  return unchanged ? null : result;
}

export function dragPair(start: Pair, target: number): PairResult {
  if (!Number.isFinite(target)) return null;
  const total = start.prev.size + start.next.size;

  for (const side of ["prev", "next"] as const) {
    const config = configOf(start, side);
    const wanted = side === "prev" ? target : total - target;
    const position = collapsedPosition(start, side);
    if (position !== null && wanted < (config.collapsedSize! + config.min) / 2) {
      return movePair(start, position, side);
    }
  }

  const range = expandedRange(start);
  return range && movePair(start, clamp(target, range.min, range.max));
}

export function stepPair(pair: Pair, delta: number): PairResult {
  if (!Number.isFinite(delta) || delta === 0) return null;
  const growing: Side = delta > 0 ? "prev" : "next";
  const shrinking: Side = delta > 0 ? "next" : "prev";
  const range = expandedRange(pair);
  if (!range || pair[shrinking].collapsed) return null;

  const total = pair.prev.size + pair.next.size;
  let target = pair.prev.size + delta;
  if (pair[growing].collapsed) {
    target = growing === "prev" ? pair.prevConfig.min : total - pair.nextConfig.min;
  }
  target = clamp(target, range.min, range.max);

  const movesAsAsked = (target - pair.prev.size) * Math.sign(delta) >= EPSILON;
  return movesAsAsked ? movePair(pair, target) : null;
}

export function edgePair(pair: Pair, edge: "min" | "max"): PairResult {
  const range = expandedRange(pair);
  return range && movePair(pair, range[edge]);
}

export function togglePair(pair: Pair): PairResult {
  let side: Side;
  if (pair.prevConfig.collapsedSize !== null) side = "prev";
  else if (pair.nextConfig.collapsedSize !== null) side = "next";
  else return null;

  const panel = pair[side];
  if (!panel.collapsed) {
    const position = collapsedPosition(pair, side);
    return position === null ? null : movePair(pair, position, side);
  }

  const range = expandedRange(pair);
  if (!range) return null;
  const { defaultSize, min } = configOf(pair, side);
  const wanted = panel.restore ?? (defaultSize !== null && defaultSize >= min ? defaultSize : min);
  const total = pair.prev.size + pair.next.size;
  return movePair(pair, clamp(side === "prev" ? wanted : total - wanted, range.min, range.max));
}

export function pairRange(pair: Pair): { min: number; max: number } {
  const range = expandedRange(pair);
  const positions = [
    pair.prev.size,
    range?.min,
    range?.max,
    collapsedPosition(pair, "prev"),
    collapsedPosition(pair, "next"),
  ].filter((position): position is number => typeof position === "number");
  return { min: Math.min(...positions), max: Math.max(...positions) };
}
