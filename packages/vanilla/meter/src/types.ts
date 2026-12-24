export type MeterRange = "optimum" | "sub-optimum" | "even-less-good";

export interface MeterOptions {
  value?: number;
  min?: number;
  max?: number;
  low?: number;
  high?: number;
  optimum?: number;
}
