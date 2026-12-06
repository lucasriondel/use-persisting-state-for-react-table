# use-persisting-state-for-react-table

> **Rewrite in progress.** The library is being rewritten from scratch with a
> smaller, filters-first API built on TanStack Table v9 and Effect. The previous
> implementation (v0.x) is still available in the git history and on npm. Do not
> use this branch in production until `1.0.0` is released.

## Repository layout

This repo is a Bun workspaces monorepo. Only one package is published:
`use-persisting-state-for-react-table`. The other workspace packages are
private and bundled into it at build time (see `docs/adr/0003-one-published-package.md`).

| Path                    | Purpose                                                   |
| ----------------------- | --------------------------------------------------------- |
| `packages/persistence`  | URL and local storage persistence                         |
| `packages/filters`      | Table-agnostic filters core                               |
| `packages/react-table`  | TanStack Table + React adapter                            |
| `packages/library`      | The published package: bundles the packages above         |
| `e2e`                   | Playwright end-to-end tests and their test app            |

## Development

```bash
bun install
bun run typecheck
bun run test            # all workspaces
bun run test:coverage   # with coverage; 100% lines and branches on packages/filters
bun run build           # builds packages/library into packages/library/dist
bun run test:e2e        # Playwright (run `bunx playwright install` first)
```

Versioning uses Changesets: run `bunx changeset` to describe a change.

## License

MIT
