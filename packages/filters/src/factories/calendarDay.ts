// Calendar days shared by the date Filters. A day is a `Date` at local
// midnight, the shape date pickers hand out. It is saved as its local
// "YYYY-MM-DD", never as a UTC timestamp, so a day saved in one time zone is
// the same day when read back in any other.
import type { Codec } from "@upsrt/persistence";
import { Schema, SchemaGetter } from "effect";

/** Local midnight of a calendar day. `setFullYear` keeps years before 100 as they are. */
const localDay = (year: number, monthIndex: number, day: number): Date => {
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, monthIndex, day);
  return date;
};

/** Local midnight of the day `date` falls on. */
export const startOfDay = (date: Date): Date => localDay(date.getFullYear(), date.getMonth(), date.getDate());

/** Number of days from `from` to `to`, both counted: the same day is 1 day long. */
export const dayCount = (from: Date, to: Date): number =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      86_400_000,
  ) + 1;

const pad = (value: number, length: number) => String(value).padStart(length, "0");

/** The local calendar day of `date` as "YYYY-MM-DD". */
export const formatDay = (date: Date): string =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Reads "YYYY-MM-DD" as local midnight of that day; throws on anything else, such as "2006-02-30". */
export const parseDay = (raw: string): Date => {
  const match = dayPattern.exec(raw);
  const date = match ? localDay(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
  if (date === undefined || formatDay(date) !== raw) throw new Error(`Not a calendar day: "${raw}"`);
  return date;
};

/** Saves a day as its local "YYYY-MM-DD". */
export const dayCodec: Codec<Date> = { encode: formatDay, decode: parseDay };

/** Bounds a day must fall within, both included. */
export interface DayBounds {
  /** The first day allowed. Its time of day is ignored. */
  readonly min?: Date;
  /** The last day allowed. Its time of day is ignored. */
  readonly max?: Date;
}

/** The bounds as days, for a Filter's signature: their time of day is ignored. */
export const daySettings = ({ min, max }: DayBounds) => ({ min: min && formatDay(min), max: max && formatDay(max) });

/** A check that `day` (at local midnight) falls within `bounds`. */
export const withinBounds = ({ min, max }: DayBounds) => {
  const first = min && startOfDay(min);
  const last = max && startOfDay(max);
  return (day: Date): boolean =>
    (first === undefined || day >= first) && (last === undefined || day <= last);
};

/** Accepts a valid `Date`, moved to the start of its day, within `bounds`. */
export const daySchema = (bounds: DayBounds) =>
  Schema.Date.pipe(
    Schema.decodeTo(Schema.Date, { decode: SchemaGetter.transform(startOfDay), encode: SchemaGetter.passthrough() }),
  ).check(Schema.makeFilter(withinBounds(bounds)));
