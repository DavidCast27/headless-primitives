/** What can be assigned to `value`. Reading it always returns an array. */
export type ToggleGroupValue = string[] | string | number | false | null | undefined;

export interface ToggleGroupOptions {
  name?: string;
  value?: string[];
  disabled?: boolean;
  required?: boolean;
  orientation?: "horizontal" | "vertical";
  type?: "single" | "multiple";
}

export interface ToggleOptions {
  value: string;
  disabled?: boolean;
  pressed?: boolean;
}

export interface ToggleGroupEvents {
  "hp-change": CustomEvent<{ value: string[] }>;
}
