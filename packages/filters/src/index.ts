// Public entry of @upsrt/filters: the table-agnostic Filters core.
// Plain TypeScript API; Effect stays internal (ADR 0001).
export type { Codec } from "@upsrt/persistence";
export type { AnyFilter, Filter, FilterOptions, FilterValue } from "./filter.ts";
export { type TextFilterOptions, textFilter } from "./factories/textFilter.ts";
export { type SelectFilterOptions, type SelectValue, selectFilter } from "./factories/selectFilter.ts";
export type { FilterStatus, Resolver, ResolverOptions } from "./resolver.ts";
export { type MultiSelectFilterOptions, multiSelectFilter } from "./factories/multiSelectFilter.ts";
