export interface ToggleOptions {
  pressed?: boolean;
  disabled?: boolean;
}

export interface ToggleEvents {
  "hp-change": CustomEvent<{ pressed: boolean }>;
}
