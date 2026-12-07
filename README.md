# Grimorio Chat Backend — private migration draft

The complete backend source now typechecks and builds without installing the private definition
package. Legacy context and memory modules resolve their exact implementations through an injected,
externally pinned server artifact. This is not yet a public release or a standalone demo server.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm build
node --test test/definition-contract/artifact-loader.test.cjs
```

Use the Node/pnpm versions declared in package.json. Runtime startup requires a reviewed definition
artifact and the existing deployment secrets. It fails closed when the artifact is missing.

Read [migration status](docs/injection-migration-status.md) for verified evidence, configuration,
limitations and remaining release gates. The original application logic, private implementation
sources and frozen request references were preserved. Nothing is approved for public visibility.

See [distribution review status](docs/distribution-review.md) for the clean-history scope and remaining release gates.
