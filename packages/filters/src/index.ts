// Public entry of @upsrt/filters: the table-agnostic Filters core.
// Plain TypeScript API; Effect stays internal (ADR 0001).
export type { Codec } from "@upsrt/persistence";
export type { AnyFilter, Filter, FilterKind, FilterOptions, FilterValue, StorageTarget } from "./filter.ts";
export { type TextFilterOptions, textFilter } from "./factories/textFilter.ts";
export { type SelectFilterOptions, type SelectValue, selectFilter } from "./factories/selectFilter.ts";
export type { FilterStatus, Resolver, ResolverOptions } from "./resolver.ts";
export { type MultiSelectFilterOptions, multiSelectFilter } from "./factories/multiSelectFilter.ts";
export { type BooleanFilterOptions, booleanFilter } from "./factories/booleanFilter.ts";
export { type CustomFilterOptions, customFilter } from "./factories/customFilter.ts";
export { type NumericFilterOptions, numericFilter } from "./factories/numericFilter.ts";
export {
  type NumericRange,
  type NumericRangeFilterOptions,
  numericRangeFilter,
} from "./factories/numericRangeFilter.ts";
export { type DateFilterOptions, dateFilter } from "./factories/dateFilter.ts";
export { type DateRange, type DateRangeFilterOptions, dateRangeFilter } from "./factories/dateRangeFilter.ts";
