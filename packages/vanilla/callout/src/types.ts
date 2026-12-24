/**
 * Callout component types
 */

export type CalloutSeverity = "info" | "success" | "warning" | "error";

export type CalloutLive = "polite" | "assertive" | "off";

export interface CalloutDismissEvent {
  // Dispatched via "hp-dismiss" when the user dismisses the callout
}
