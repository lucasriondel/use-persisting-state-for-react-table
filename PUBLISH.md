# Publishing

Only `use-persisting-state-for-react-table` (`packages/library`) is published
to npm. The other workspace packages are `"private": true` and bundled into it
at build time, so Changesets never versions or publishes them.

## Release flow

1. **Describe the change.** In the pull request, run `bunx changeset`, pick
   `use-persisting-state-for-react-table` and the bump (patch, minor, major),
   and commit the generated `.changeset/*.md` file.
2. **Merge to `main`.** The `Release` workflow
   (`.github/workflows/release.yml`) runs typecheck and tests, then
   `changesets/action`:
   - with pending changesets, it opens or updates a "Release: version packages"
     pull request. That pull request runs `bun run version-packages`
     (`changeset version`, then `bun install` to update `bun.lock`): it bumps
     the version, writes `packages/library/CHANGELOG.md` and deletes the
     consumed changesets.
3. **Merge the "Release: version packages" pull request.** The workflow runs
   again with no changesets left and calls `bun run release`: `bun run build`,
   then `changeset publish`, which publishes every public package whose version
   is not on npm yet (with npm provenance) and pushes a git tag for it.

`npm publish` runs the package's `prepack` script, which copies the root
`README.md` and `LICENSE` into `packages/library` so they ship in the tarball.

## Setup

- **npm trusted publisher**: on npmjs.com, in the settings of
  `use-persisting-state-for-react-table`, set the GitHub Actions trusted
  publisher to this repository and the workflow file `release.yml`. Publishing
  uses OIDC, so no `NPM_TOKEN` secret is needed.
- **Workflow permissions**: Settings, Actions, General: "Read and write
  permissions" and "Allow GitHub Actions to create and approve pull requests",
  so the workflow can open the version pull request and push tags.

## Check a release locally

Nothing here talks to the npm registry:

```bash
bunx changeset status --verbose        # the bump each package gets
bun run build
cd packages/library && npm pack --dry-run   # dist/, README.md, LICENSE, package.json only
```

To preview `changeset version`, run `bun run version-packages` in a throwaway
worktree and discard it.

## 1.0.0: manual steps left

The code side of the 1.0.0 release is ready (`.changeset/one-point-oh.md`
bumps the package to `1.0.0`). These steps are left to the owner:

1. **Merge** the release-prep pull request (`rewrite/filters` into `main`),
   after setting up the trusted publisher and the workflow permissions above.
2. **Release via Changesets**: merge the "Release: version packages" pull
   request the workflow opens. It publishes `use-persisting-state-for-react-table@1.0.0`.
   Check https://www.npmjs.com/package/use-persisting-state-for-react-table.
3. **Deprecate the old packages on npm** with a pointer:

   ```bash
   npm deprecate use-url-state-reacthook "Moved into use-persisting-state-for-react-table (useUrlState): https://github.com/lucasriondel/use-persisting-state-for-react-table"
   npm deprecate @lucasriondel/use-local-storage-reacthook "Moved into use-persisting-state-for-react-table (useLocalStorageState): https://github.com/lucasriondel/use-persisting-state-for-react-table"
   ```

4. **Archive both old GitHub repos**, `lucasriondel/use-url-state-reacthook`
   and `lucasriondel/use-local-storage-reacthook`, with a pointer: add a note
   at the top of each README ("Moved into
   [use-persisting-state-for-react-table](https://github.com/lucasriondel/use-persisting-state-for-react-table)"),
   set the repo description to the same, then archive it (Settings, Danger
   Zone, Archive this repository, or
   `gh repo archive lucasriondel/use-url-state-reacthook`).
