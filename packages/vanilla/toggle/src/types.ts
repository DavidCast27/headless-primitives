export interface StandaloneToggleOptions {
  value?: string;
  pressed?: boolean;
  disabled?: boolean;
}

export interface ToggleEvents {
  "hp-change": CustomEvent<{ pressed: boolean }>;
  "hp-toggle-press": CustomEvent<{ value: string }>;
}
