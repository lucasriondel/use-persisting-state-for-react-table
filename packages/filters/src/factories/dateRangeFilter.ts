import type { Codec } from "@upsrt/persistence";
import { Schema, SchemaGetter } from "effect";
import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";
import type { DayBounds } from "./bounds.ts";
import { dayCount, daySettings, formatDay, parseDay, startOfDay, withinBounds } from "./calendarDay.ts";

/**
 * A range of calendar days, both ends included. A missing end is open. Same
 * shape as a date picker's range, e.g. react-day-picker's `DateRange`.
 */
export interface DateRange {
  readonly from?: Date | undefined;
  readonly to?: Date | undefined;
}

export interface DateRangeFilterOptions<Id extends string> extends FilterOptions<Id, DateRange>, DayBounds {
  /** The fewest days a range may span, both ends counted. An open range is endless, so always long enough. */
  readonly minDays?: number;
  /** The most days a range may span, both ends counted. An open range is endless, so always too long. */
  readonly maxDays?: number;
}

const separator = "..";

/** Saves a range as "from..to", each end "YYYY-MM-DD" and an open end left empty: "2024-01-01..". */
const dateRangeCodec: Codec<DateRange> = {
  encode: ({ from, to }) => `${from ? formatDay(from) : ""}${separator}${to ? formatDay(to) : ""}`,
  decode: (raw) => {
    const ends = raw.split(separator);
    if (ends.length !== 2) throw new Error(`Not a date range: "${raw}"`);
    const [from = "", to = ""] = ends;
    return {
      ...(from === "" ? {} : { from: parseDay(from) }),
      ...(to === "" ? {} : { to: parseDay(to) }),
    };
  },
};

/** The range with each set end at the start of its day, and no key for an open end. */
const normalize = ({ from, to }: DateRange): DateRange => ({
  ...(from === undefined ? {} : { from: startOfDay(from) }),
  ...(to === undefined ? {} : { to: startOfDay(to) }),
});

const Range = Schema.Struct({ from: Schema.optional(Schema.Date), to: Schema.optional(Schema.Date) });

/** Accepts a range with at least one end, in order, within the bounds and the range length. */
const dateRangeSchema = (options: DateRangeFilterOptions<string>) => {
  const inBounds = withinBounds(options);
  const { minDays = 0, maxDays = Number.POSITIVE_INFINITY } = options;
  const length = ({ from, to }: DateRange) =>
    from === undefined || to === undefined ? Number.POSITIVE_INFINITY : dayCount(from, to);
  const isValid = (range: DateRange): boolean => {
    const ends = [range.from, range.to].filter((end) => end !== undefined);
    const days = length(range);
    return ends.length > 0 && ends.every(inBounds) && days >= Math.max(minDays, 1) && days <= maxDays;
  };
  return Range.pipe(
    Schema.decodeTo(Range, { decode: SchemaGetter.transform(normalize), encode: SchemaGetter.passthrough() }),
  ).check(Schema.makeFilter(isValid));
};

/**
 * Declares a date range Filter. Its value is a `DateRange` of calendar days
 * (`Date`s at local midnight). Ranges with an end outside `min`/`max`, ending
 * before they start, or outside `minDays`/`maxDays` are dropped. The built-in
 * codec saves "YYYY-MM-DD..YYYY-MM-DD", read back as the same days in any time zone.
 */
export const dateRangeFilter = <const Id extends string>(
  options: DateRangeFilterOptions<Id>,
): Filter<Id, DateRange> =>
  defineFilter(
    {
      kind: "dateRange",
      codec: dateRangeCodec,
      schema: dateRangeSchema(options),
      settings: { ...daySettings(options), minDays: options.minDays, maxDays: options.maxDays },
    },
    options,
  );
