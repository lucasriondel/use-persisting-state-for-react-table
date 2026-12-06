import { defineFilter } from "../defineFilter.ts";
import type { Filter, FilterOptions } from "../filter.ts";
import type { DayBounds } from "./bounds.ts";
import { dayCodec, daySchema, daySettings } from "./calendarDay.ts";

export interface DateFilterOptions<Id extends string> extends FilterOptions<Id, Date>, DayBounds {}

/**
 * Declares a single-date Filter. Its value is a calendar day: a `Date` at
 * local midnight. Days outside `min`/`max` are dropped. The built-in codec
 * saves the day as "YYYY-MM-DD", so it reads back as the same day in any time zone.
 */
export const dateFilter = <const Id extends string>(options: DateFilterOptions<Id>): Filter<Id, Date> =>
  defineFilter({ kind: "date", codec: dayCodec, schema: daySchema(options), settings: daySettings(options) }, options);
