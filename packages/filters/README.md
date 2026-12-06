# @upsrt/filters (internal)

The table-agnostic Filters core. Private workspace package, bundled into
`use-persisting-state-for-react-table`. Effect is used inside, never in the
public types (ADR 0001). No per-row matching (ADR 0002).

## Shapes

- `Filter<Id, V>` (`src/filter.ts`): what a factory returns. Plain data:
  `kind`, `id` (also the storage key), `columnId` (defaults to `id`),
  `codec: Codec<V>` (`{ encode, decode }` to and from a string),
  `storage: StorageTarget | undefined` (`"url"` or `"localStorage"`;
  `undefined` follows the list default given to `useTableState`) and
  `parse(value: unknown): V | undefined` (`undefined` = empty or invalid).
- `FilterOptions<Id, V>`: options every factory accepts (`id`, `column?`,
  `codec?`, `storage?`). `defineFilter` handles them all, so a factory gets
  storage targets for free. A factory's own options interface extends it.
- `defineFilter(definition, options)`: builds a `Filter` from a
  `FilterDefinition<V>` (`kind`, built-in `codec`, Effect `schema` that accepts
  only the non-empty valid values) and the user's options.
- `Resolver<T>` (`src/resolver.ts`): what supplies a Filter's options, a
  static list or a sync function. Factories read options only through
  `resolveOptions`, so async Resolvers (#10) extend that one place.
- `@upsrt/filters/internal`: helpers for the adapter only (`storageCodec`,
  whose `onStale` callback tells the adapter to rewrite or remove a saved
  value the Filter dropped or changed). Never re-exported by the published
  package.

The adapter (`@upsrt/react-table`, `useTableState`) only uses the `Filter`
interface, so a new factory needs no adapter change.

## Adding a factory

1. `src/factories/<name>Filter.ts`: export `<Name>FilterOptions<Id>`
   (extends `FilterOptions<Id, V>`) and
   `<name>Filter = <const Id extends string>(options) => defineFilter({ kind, codec, schema }, options)`.
   - The built-in codec must round-trip `V` through a plain string without
     guessing types: never `JSON.parse` a value whose type is a string.
   - The schema decides what `parse` keeps: reject empty values, check bounds.
2. `src/index.ts`: add one export line.
3. `test/<name>Filter.test.ts` (`@effect/vitest`): column link, codec
   round-trip, `parse` (valid, empty, invalid) and type-level tests with
   `expectTypeOf` (`Filter<"id", V>`, `FilterValue`). Coverage must stay 100%.
4. Hook and e2e coverage: a `useTableState` test in
   `packages/react-table/test/`, a control and a column in
   `e2e/test-app/src/App.tsx` (`api.ts` already filters the old columns) and a spec in
   `e2e/tests/<name>-filter.spec.ts`.

`textFilter` (`src/factories/textFilter.ts`) is the reference example.
`customFilter` is the one factory without a built-in codec: its options make
`codec` required, its value type comes from that codec, and its schema only
rejects `undefined` and `null` (validation of saved values lives in
`codec.decode`).
