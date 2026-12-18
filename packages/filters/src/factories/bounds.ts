// The bounds factory options set, as plain types. Kept apart from the
// modules that check them with Effect, so the published type declarations,
// which use these types, never import Effect (ADR 0001).

/** Bounds of a numeric Filter. A value outside them is rejected, never clamped. */
export interface NumericBounds {
  /** The smallest accepted value. */
  readonly min?: number;
  /** The largest accepted value. */
  readonly max?: number;
  /** The gap between accepted values, counted from `min` (or from 0 without one). */
  readonly step?: number;
}

/** Bounds a day must fall within, both included. */
export interface DayBounds {
  /** The first day allowed. Its time of day is ignored. */
  readonly min?: Date;
  /** The last day allowed. Its time of day is ignored. */
  readonly max?: Date;
}
