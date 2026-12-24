export type SkeletonShape = "text" | "circle" | "rect";

export interface SkeletonOptions {
  loading?: boolean;
  as?: SkeletonShape;
}
