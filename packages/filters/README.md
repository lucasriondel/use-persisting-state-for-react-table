# @upsrt/filters (internal)

The table-agnostic Filters core. Private workspace package, bundled into
`use-persisting-state-for-react-table`. Effect is used inside, never in the
public types (ADR 0001). No per-row matching (ADR 0002).

## Shapes

- `Filter<Id, V>` (`src/filter.ts`): what a factory returns. Plain data:
  `kind` (a `FilterKind`, one per factory), `id` (also the storage key), `columnId` (defaults to `id`),
  `codec: Codec<V>` (`{ encode, decode }` to and from a string),
  `storage: StorageTarget | undefined` (`"url"` or `"localStorage"`;
  `undefined` follows the list default given to `useTableState`) and
  `parse(value: unknown): V | undefined` (`undefined` = empty or invalid).
- `FilterOptions<Id, V>`: options every factory accepts (`id`, `column?`,
  `codec?`, `storage?`). `defineFilter` handles them all, so a factory gets
  storage targets for free. A factory's own options interface extends it.
- `defineFilter(definition, options)` (`src/defineFilter.ts`): builds a
  `Filter` from a `FilterDefinition<V>` (`kind`, built-in `codec`, Effect
  `schema` that accepts only the non-empty valid values) and the user's
  options.
- Effect stays out of the published type declarations: a module whose
  exported types are public (`src/filter.ts`, `src/factories/bounds.ts`, the
  persistence package's `src/codec.ts`) must not import `effect`. Effect-typed
  helpers live in their own modules (`defineFilter.ts`, `calendarDay.ts`,
  `boundedNumber.ts`). `packages/library/test/bundle.test.ts` checks the built
  `index.d.ts` imports nothing but TanStack Table and React.
- `Resolver<T>` (`src/resolver.ts`): what supplies a Filter's options, a
  static list, a sync function or an async function. Factories wrap it with
  `optionsOf(resolver)` and read options only through `current()`. A function
  is detected as async on its first call (it returned a promise): it is then
  called once, and `current()` is empty until it resolves.
- Every `Filter` has `status(): "ready" | "loading" | "error"` (`"error"`: the
  async Resolver rejected, the Filter has no options), `settled()` (resolves
  once not loading, never rejects) and `showSavedWhileLoading` (opt-in factory
  option from `ResolverOptions`, off by default). `defineFilter` fills the
  first two from the definition's optional `options`, so a factory without a
  Resolver is always `"ready"`, and reads `showSavedWhileLoading` from the
  user's options: a factory taking a Resolver extends `ResolverOptions` and
  passes its options along, with nothing to forward by hand.
- Every `Filter` has a `signature`: plain data summing up its declaration
  (kind, id, column, storage, codec, and the factory's `settings` such as
  bounds or the Resolver; functions stand for their source code; the user's
  `deps` stand for the values those functions read). The adapter
  keeps a Filter from one render to the next while its signature is the same.
  A factory whose options change what `parse` accepts passes them to
  `defineFilter` as `settings`.
- `@upsrt/filters/internal`: helpers for the adapter only. `storageCodec`
  never reads a saved string: it hands it over as a `SavedString` (and saves
  one back as is), so storage keeps it while the Filter's options are not
  ready. `restore(filter, saved)` then returns `{ value, stale }`: the value
  read through the Filter's codec and `parse` step, and whether storage should
  be rewritten because the Filter dropped or changed it. While the options are
  not ready it is never stale, and the value is none (or, with
  `showSavedWhileLoading`, the codec's reading, unchecked). Both are pure, so
  the adapter can call them during render. Never re-exported by the published
  package.

The adapter (`@upsrt/react-table`, `useTableState`) only uses the `Filter`
interface, so a new factory needs no adapter change.

`useTableState` returns `filterStatus` (each Filter's status by id) and
re-renders when an async Resolver settles. While a Filter is loading or in
error, its saved value stays in storage, unapplied (unless
`showSavedWhileLoading`), and changes to other Filters do not touch it.

## Adding a factory

1. `src/factories/<name>Filter.ts`: export `<Name>FilterOptions<Id>`
   (extends `FilterOptions<Id, V>`) and
   `<name>Filter = <const Id extends string>(options) => defineFilter({ kind, codec, schema }, options)`.
   - The built-in codec must round-trip `V` through a plain string without
     guessing types: never `JSON.parse` a value whose type is a string.
   - The schema decides what `parse` keeps: reject empty values, check bounds.
   - Pass the options that change what `parse` accepts (bounds, a Resolver)
     as `settings`, for the Filter's `signature`.
   - Bounds and other plain option types go in `bounds.ts` (or another module
     without Effect), never next to an Effect schema.
2. `src/filter.ts`: add the factory's kind to `FilterKind`.
   `src/index.ts`: add one export line.
3. `test/<name>Filter.test.ts` (`@effect/vitest`): column link, codec
   round-trip, `parse` (valid, empty, invalid) and type-level tests with
   `expectTypeOf` (`Filter<"id", V>`, `FilterValue`). Coverage must stay 100%.
4. Hook and e2e coverage: a `useTableState` test in
   `packages/react-table/test/`, a control and a column in
   `e2e/test-app/src/App.tsx` (`api.ts` already filters the old columns) and e2e
   tests in the spec of its family, `e2e/tests/<family>-filter.spec.ts`: a
   factory sharing a value type with another one joins that spec
   (`multiSelectFilter` in `select-filter.spec.ts`, `numericRangeFilter` in
   `numeric-filter.spec.ts`, `dateRangeFilter` in `date-filter.spec.ts`); a new
   family gets its own spec.

`textFilter` (`src/factories/textFilter.ts`) is the reference example.
Some factories' `parse` changes a value rather than only accepting or
rejecting it: `multiSelectFilter` drops repeated items and items not among the
options, and `numericRangeFilter` swaps a reversed range into order. Read back from storage, the swapped value no longer encodes to the
saved string, so `restore` reports it stale and the adapter rewrites storage
(`"80000,50000"` becomes `"50000,80000"`).
`customFilter` is the one factory without a built-in codec: its options make
`codec` required, its value type comes from that codec, and its schema only
rejects `undefined` and `null` (validation of saved values lives in
`codec.decode`).
