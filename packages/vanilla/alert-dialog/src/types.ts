/**
 * Alert Dialog component event types
 *
 * Follows the W3C Alert Dialog pattern:
 * https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/
 */

export interface AlertDialogOpenEvent {
  // Dispatched via "hp-open" when the alert dialog opens
}

export interface AlertDialogCloseEvent {
  // Dispatched via "hp-close" when the alert dialog closes
}

export interface AlertDialogCancelEvent {
  // Dispatched via "hp-cancel" when the user activates the cancel control
}

export interface AlertDialogActionEvent {
  // Dispatched via "hp-action" when the user activates the action (confirm) control
}
