/** Scores an item for a query. `0` and `false` hide the item; higher numbers rank better. */
export type CommandFilterFunction = (
  text: string,
  query: string,
  item: HTMLElement,
) => number | boolean;

export type CommandFilter = "fuzzy" | "exact" | "none" | CommandFilterFunction;

export interface CommandSelectDetail {
  value: string;
}

export interface CommandHighlightDetail {
  value: string;
}
