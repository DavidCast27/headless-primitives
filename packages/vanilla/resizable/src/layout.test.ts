import { describe, expect, it } from "vitest";
import {
  createConfig,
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
  type PanelConfig,
  type PanelLayout,
} from "./layout.js";

type Raw = Parameters<typeof createConfig>[0];

const cfg = (o: Partial<Raw> = {}): PanelConfig =>
  createConfig({
    minSize: 0,
    maxSize: 100,
    collapsible: false,
    collapsedSize: 0,
    defaultSize: null,
    ...o,
  });

const round = (n: number) => Math.round(n * 1e4) / 1e4;
const sizes = (layout: PanelLayout[]) => layout.map((panel) => round(panel.size));
const collapsed = (layout: PanelLayout[]) => layout.map((panel) => panel.collapsed);

const open = (size: number, restore: number | null = null): PanelLayout => ({
  size,
  collapsed: false,
  restore,
});
const shut = (size: number, restore: number | null = null): PanelLayout => ({
  size,
  collapsed: true,
  restore,
});

const A = cfg({ minSize: 15, collapsible: true });
const B = cfg({ minSize: 30 });

const pair = (overrides: Partial<Pair> = {}): Pair => ({
  prev: open(25),
  next: open(75),
  prevConfig: A,
  nextConfig: B,
  ...overrides,
});
const fromCollapsed = (overrides: Partial<Pair> = {}): Pair =>
  pair({ prev: shut(0), next: open(100), ...overrides });

const changed = (result: PairResult): [PanelLayout, PanelLayout] => {
  expect(result).not.toBeNull();
  return result as [PanelLayout, PanelLayout];
};

describe("createConfig", () => {
  it("falls back to 0 and 100 for non-numeric limits", () => {
    expect(cfg({ minSize: NaN, maxSize: NaN })).toMatchObject({ min: 0, max: 100 });
  });

  it("clamps limits to the percentage range", () => {
    expect(cfg({ minSize: -5, maxSize: 140 })).toMatchObject({ min: 0, max: 100 });
  });

  it("raises max to min when they cross", () => {
    expect(cfg({ minSize: 60, maxSize: 40 })).toMatchObject({ min: 60, max: 60 });
  });

  it("keeps a collapsed size below min", () => {
    expect(cfg({ collapsible: true, minSize: 15, collapsedSize: 5 }).collapsedSize).toBe(5);
  });

  it("cannot collapse when the collapsed size is not below min", () => {
    expect(cfg({ collapsible: true, minSize: 5, collapsedSize: 5 }).collapsedSize).toBeNull();
  });

  it("ignores a non-numeric default size", () => {
    expect(cfg({ defaultSize: NaN }).defaultSize).toBeNull();
  });
});

describe("initialLayout", () => {
  const defaults = (...values: (number | null)[]) =>
    values.map((defaultSize) => cfg({ defaultSize }));

  it("shares the remaining space between panels without a default", () => {
    expect(sizes(initialLayout(defaults(25, null, null)))).toEqual([25, 37.5, 37.5]);
  });

  it("scales defaults that do not add up to 100", () => {
    expect(sizes(initialLayout(defaults(50, 50, 100)))).toEqual([25, 25, 50]);
  });

  it("returns an empty layout without panels", () => {
    expect(initialLayout([])).toEqual([]);
  });

  it("prefers adding up to 100 over a max limit", () => {
    expect(sizes(initialLayout([cfg({ maxSize: 40 })]))).toEqual([100]);
  });
});

describe("requestLayout", () => {
  const collapsible = () => [cfg({ minSize: 20, collapsible: true }), cfg()];

  it("raises a panel to its min", () => {
    expect(sizes(requestLayout([10, 90], [cfg({ minSize: 20 }), cfg()]))).toEqual([20, 80]);
  });

  it("lowers a panel to its max", () => {
    expect(sizes(requestLayout([50, 50], [cfg({ maxSize: 30 }), cfg()]))).toEqual([30, 70]);
  });

  it("ignores limits that cannot be satisfied together", () => {
    const configs = [cfg({ minSize: 60 }), cfg({ minSize: 60 })];
    expect(sizes(requestLayout([50, 50], configs))).toEqual([50, 50]);
  });

  it("collapses a panel requested below the midpoint", () => {
    const layout = requestLayout([5, 95], collapsible());
    expect(sizes(layout)).toEqual([0, 100]);
    expect(collapsed(layout)).toEqual([true, false]);
  });

  it("raises a panel requested above the midpoint to its min", () => {
    const layout = requestLayout([12, 88], collapsible());
    expect(sizes(layout)).toEqual([20, 80]);
    expect(collapsed(layout)).toEqual([false, false]);
  });

  it("splits all-zero requests equally", () => {
    expect(sizes(requestLayout([0, 0], [cfg(), cfg()]))).toEqual([50, 50]);
  });

  it("treats missing and non-finite requests as zero", () => {
    expect(sizes(requestLayout([NaN, 50], [cfg(), cfg()]))).toEqual([0, 100]);
    expect(sizes(requestLayout([Infinity], [cfg(), cfg()]))).toEqual([50, 50]);
  });

  it("adds up to 100 when collapsed sizes alone exceed it", () => {
    const wide = cfg({ minSize: 80, collapsible: true, collapsedSize: 60 });
    expect(sizes(requestLayout([0, 0, 100], [wide, wide, cfg()]))).toEqual([50, 50, 0]);
  });
});

describe("joinLayout", () => {
  const configs = (defaultSize: number | null) => [cfg(), cfg(), cfg({ defaultSize })];

  it("gives a new panel its default and shrinks the others", () => {
    expect(sizes(joinLayout([open(50), open(50), null], configs(20)))).toEqual([40, 40, 20]);
  });

  it("gives a new panel without a default an equal share", () => {
    expect(sizes(joinLayout([open(50), open(50), null], configs(null)))).toEqual([
      33.3333, 33.3333, 33.3333,
    ]);
  });

  it("leaves collapsed panels collapsed", () => {
    const first = cfg({ minSize: 15, collapsible: true, collapsedSize: 5 });
    const layout = joinLayout(
      [shut(5, 30), open(95), null],
      [first, cfg(), cfg({ defaultSize: 20 })],
    );
    expect(sizes(layout)).toEqual([5, 75, 20]);
    expect(collapsed(layout)).toEqual([true, false, false]);
    expect(layout[0].restore).toBe(30);
  });

  it("grows the others proportionally after a removal", () => {
    expect(sizes(joinLayout([open(20), open(60)], [cfg(), cfg()]))).toEqual([25, 75]);
  });

  it("expands a collapsed panel that can no longer collapse", () => {
    const layout = joinLayout([shut(0), open(100), null], configs(20));
    expect(collapsed(layout)).toEqual([false, false, false]);
    expect(sizes(layout)).toEqual([0, 80, 20]);
  });
});

describe("fitLayout", () => {
  const collapsible = cfg({ minSize: 15, collapsible: true });

  it("grows panels that leave space unused", () => {
    expect(sizes(fitLayout([open(25), open(25)], [cfg(), cfg()]))).toEqual([50, 50]);
  });

  it("expands the last panel when all are collapsed", () => {
    const layout = fitLayout([shut(0), shut(0)], [collapsible, collapsible]);
    expect(sizes(layout)).toEqual([0, 100]);
    expect(collapsed(layout)).toEqual([true, false]);
  });

  it("expands a collapsed panel that can no longer collapse", () => {
    const layout = fitLayout([shut(0), open(100)], [cfg({ minSize: 15 }), cfg()]);
    expect(sizes(layout)).toEqual([15, 85]);
    expect(collapsed(layout)).toEqual([false, false]);
  });

  it("never collapses a panel", () => {
    const layout = fitLayout([open(2), open(98)], [collapsible, cfg()]);
    expect(sizes(layout)).toEqual([15, 85]);
    expect(collapsed(layout)).toEqual([false, false]);
  });

  it.each([
    [
      [10, 45, 45],
      [cfg({ minSize: 30 }), cfg({ maxSize: 30 }), cfg()],
      [30, 30, 40],
    ],
    [
      [5, 60, 25, 10],
      [cfg({ minSize: 20 }), cfg({ maxSize: 30 }), cfg(), cfg({ minSize: 15 })],
      [20, 30, 35, 15],
    ],
  ])("settles mixed min and max violations over several passes (%j)", (from, configs, expected) => {
    expect(
      sizes(
        fitLayout(
          from.map((size) => open(size)),
          configs,
        ),
      ),
    ).toEqual(expected);
  });

  it("returns new objects", () => {
    const panel = open(100);
    expect(fitLayout([panel], [cfg()])[0]).not.toBe(panel);
  });
});

describe("dragPair", () => {
  it.each([
    [40, [40, 60]],
    [10, [15, 85]],
    [90, [70, 30]],
  ])("keeps a drag to %s within both limits", (target, expected) => {
    expect(sizes(changed(dragPair(pair(), target)))).toEqual(expected);
  });

  it("collapses prev below the midpoint and remembers its size", () => {
    const result = changed(dragPair(pair(), 5));
    expect(sizes(result)).toEqual([0, 100]);
    expect(collapsed(result)).toEqual([true, false]);
    expect(result[0].restore).toBe(25);
  });

  it("does not collapse when the other panel cannot take the space", () => {
    const result = changed(dragPair(pair({ nextConfig: cfg({ minSize: 30, maxSize: 80 }) }), 5));
    expect(sizes(result)).toEqual([20, 80]);
    expect(collapsed(result)).toEqual([false, false]);
  });

  it("collapses next below its midpoint", () => {
    const nextConfig = cfg({ minSize: 30, collapsible: true });
    const result = changed(dragPair(pair({ nextConfig }), 90));
    expect(sizes(result)).toEqual([100, 0]);
    expect(collapsed(result)).toEqual([false, true]);
    expect(result[1].restore).toBe(75);
  });

  it("prefers collapsing prev when both could collapse", () => {
    const wide = cfg({ minSize: 80, collapsible: true });
    const both = pair({ prev: open(50), next: open(50), prevConfig: wide, nextConfig: wide });
    expect(collapsed(changed(dragPair(both, 30)))).toEqual([true, false]);
  });

  it("returns null when nothing changes", () => {
    expect(dragPair(pair(), 25)).toBeNull();
  });

  it("ignores floating point noise", () => {
    expect(dragPair(pair(), 25 + 1e-12)).toBeNull();
  });

  it("returns null for a non-numeric target", () => {
    expect(dragPair(pair(), NaN)).toBeNull();
  });

  it("restores a collapsed panel to its min", () => {
    const result = changed(dragPair(fromCollapsed(), 10));
    expect(sizes(result)).toEqual([15, 85]);
    expect(collapsed(result)).toEqual([false, false]);
  });
});

describe("stepPair", () => {
  it.each([
    [-1, [24, 76]],
    [10, [35, 65]],
  ])("moves the pair by %s", (delta, expected) => {
    expect(sizes(changed(stepPair(pair(), delta)))).toEqual(expected);
  });

  it("stops at min without collapsing", () => {
    expect(stepPair(pair({ prev: open(15), next: open(85) }), -1)).toBeNull();
  });

  it("takes a growing collapsed panel to its min", () => {
    const result = changed(stepPair(fromCollapsed(), 1));
    expect(sizes(result)).toEqual([15, 85]);
    expect(collapsed(result)).toEqual([false, false]);
  });

  it("does not shrink a collapsed panel", () => {
    expect(stepPair(fromCollapsed(), -1)).toBeNull();
  });

  it("returns null for a non-numeric delta", () => {
    expect(stepPair(pair(), NaN)).toBeNull();
  });
});

describe("edgePair", () => {
  it.each([
    ["min", [15, 85]],
    ["max", [70, 30]],
  ] as const)("moves prev to its %s reachable size", (edge, expected) => {
    expect(sizes(changed(edgePair(pair(), edge)))).toEqual(expected);
  });

  it("returns null when the limits leave no expanded position", () => {
    const tight = cfg({ minSize: 60 });
    expect(edgePair(pair({ prevConfig: tight, nextConfig: tight }), "min")).toBeNull();
  });
});

describe("togglePair", () => {
  it("collapses and then restores prev", () => {
    const first = changed(togglePair(pair()));
    expect(sizes(first)).toEqual([0, 100]);
    const second = changed(togglePair(pair({ prev: first[0], next: first[1] })));
    expect(sizes(second)).toEqual([25, 75]);
    expect(collapsed(second)).toEqual([false, false]);
  });

  it.each([
    [35, [35, 65]],
    [null, [15, 85]],
  ])("restores with default size %s when there is no last size", (defaultSize, expected) => {
    const prevConfig = cfg({ minSize: 15, collapsible: true, defaultSize });
    expect(sizes(changed(togglePair(fromCollapsed({ prevConfig }))))).toEqual(expected);
  });

  it("collapses next when only next is collapsible", () => {
    const result = changed(
      togglePair(
        pair({
          prevConfig: cfg({ minSize: 15 }),
          nextConfig: cfg({ minSize: 30, collapsible: true }),
        }),
      ),
    );
    expect(sizes(result)).toEqual([100, 0]);
    expect(collapsed(result)).toEqual([false, true]);
  });

  it("returns null when neither panel is collapsible", () => {
    expect(togglePair(pair({ prevConfig: cfg() }))).toBeNull();
  });
});

describe("pairRange", () => {
  it("extends to a reachable collapsed position", () => {
    expect(pairRange(pair())).toEqual({ min: 0, max: 70 });
  });

  it("stays expanded when collapsing is not reachable", () => {
    const nextConfig = cfg({ minSize: 30, maxSize: 80 });
    expect(pairRange(pair({ nextConfig }))).toEqual({ min: 20, max: 70 });
  });

  it("always contains the current size", () => {
    const tight = cfg({ minSize: 60 });
    expect(pairRange(pair({ prevConfig: tight, nextConfig: tight }))).toEqual({
      min: 25,
      max: 25,
    });
  });
});

describe("pair operations with a collapsed size above 0", () => {
  const slim = cfg({ minSize: 15, collapsible: true, collapsedSize: 5 });
  const base = (overrides: Partial<Pair> = {}) => pair({ prevConfig: slim, ...overrides });
  const atRail = () => base({ prev: shut(5), next: open(95) });

  it("drags into the collapsed size below the midpoint", () => {
    const result = changed(dragPair(base(), 9));
    expect(sizes(result)).toEqual([5, 95]);
    expect(collapsed(result)).toEqual([true, false]);
    expect(result[0].restore).toBe(25);
  });

  it("stops at min above the midpoint", () => {
    const result = changed(dragPair(base(), 11));
    expect(sizes(result)).toEqual([15, 85]);
    expect(collapsed(result)).toEqual([false, false]);
  });

  it("collapses next to its collapsed size", () => {
    const nextConfig = cfg({ minSize: 30, collapsible: true, collapsedSize: 4 });
    const result = changed(dragPair(base({ nextConfig }), 90));
    expect(sizes(result)).toEqual([96, 4]);
    expect(collapsed(result)).toEqual([false, true]);
  });

  it("does not collapse when the other panel cannot take the space", () => {
    const nextConfig = cfg({ minSize: 30, maxSize: 92 });
    const result = changed(dragPair(base({ nextConfig }), 5));
    expect(sizes(result)).toEqual([15, 85]);
    expect(collapsed(result)).toEqual([false, false]);
  });

  it("steps a collapsed panel to its min, never below its collapsed size", () => {
    expect(sizes(changed(stepPair(atRail(), 1)))).toEqual([15, 85]);
    expect(stepPair(atRail(), -1)).toBeNull();
  });

  it("moves a collapsed panel to its min edge", () => {
    const result = changed(edgePair(atRail(), "min"));
    expect(sizes(result)).toEqual([15, 85]);
    expect(collapsed(result)).toEqual([false, false]);
  });

  it("toggles to the collapsed size and back", () => {
    const first = changed(togglePair(base()));
    expect(sizes(first)).toEqual([5, 95]);
    const second = changed(togglePair(base({ prev: first[0], next: first[1] })));
    expect(sizes(second)).toEqual([25, 75]);
  });

  it("reports the collapsed size as the smallest reachable size", () => {
    expect(pairRange(base())).toEqual({ min: 5, max: 70 });
  });
});

describe("keepRestore", () => {
  const write = (before: (PanelLayout | undefined)[], written: number[]) =>
    keepRestore(before, requestLayout(written, [A, B]));
  const toggled = ([prev, next]: PanelLayout[]) => changed(togglePair(pair({ prev, next })));

  it("remembers the size a written collapse replaced", () => {
    const after = write([open(25), open(75)], [0, 100]);
    expect(after[0].restore).toBe(25);
    expect(sizes(toggled(after))).toEqual([25, 75]);
  });

  it("keeps the remembered size when a collapsed panel is written again", () => {
    const twice = write(write([open(25), open(75)], [0, 100]), [0, 100]);
    expect(twice[0].restore).toBe(25);
    expect(sizes(toggled(twice))).toEqual([25, 75]);
  });

  it("remembers nothing without an earlier layout", () => {
    expect(write([undefined, undefined], [0, 100])[0].restore).toBeNull();
  });

  it("remembers nothing for an expanded panel", () => {
    const after = write([shut(0, 25), open(100)], [40, 60]);
    expect(after.map((panel) => panel.restore)).toEqual([null, null]);
  });
});
