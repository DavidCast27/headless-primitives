export interface MenubarValueChangeDetail {
  /** The open menu, or `""` when all are closed. */
  value: string;
}

export interface MenubarSelectDetail {
  value: string;
  /** The text of the item, or `null` without one. */
  label: string | null;
  item: HTMLElement;
}

export interface MenubarCheckedChangeDetail {
  checked: boolean;
}

export interface MenubarRadioChangeDetail {
  value: string;
}
