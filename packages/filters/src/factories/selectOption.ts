// Select options shared by the select Filters: which values are options, and
// how an option is saved without losing its type.
import type { ResolvedOptions } from "../resolver.ts";

/** A value a select Filter can hold: one of its options. */
export type SelectValue = string | number;

/** Is `value` one of the options supplied right now? */
export const isOption = <V>(options: ResolvedOptions<V>, value: unknown): value is V => options.current().includes(value as V);

/**
 * Saves an option as its string form, and restores it as the option with that
 * string form, so a number option comes back as a number and a string option
 * that looks like a number stays a string.
 */
export const optionCodec = <V extends SelectValue>(options: ResolvedOptions<V>) => ({
  encode: (value: V): string => String(value),
  decode: (raw: string): V | string => options.current().find((option) => String(option) === raw) ?? raw,
});
