# Distribution review status

This repository has a new independent history. It remains private for review. No original Git
history, private definition implementation, knowledge archive or request captures are imported.
A new history is not a privacy certification of every current identifier or rule.

## Reproducible public-dependency checks

Run `pnpm install --frozen-lockfile --ignore-scripts`, then `pnpm validate:distribution` with the
Node and pnpm versions declared in package.json. This bounded check covers declaration privacy,
formatting, lint, full compilation and synthetic contract/loader behavior without a private package.
It is not the full application acceptance gate. `pnpm validate` now runs this documented public
check. Research commands and their original map are preserved in the private archive; runtime
acceptance commands remain separate and explicitly require an injected definition.

## Private preservation and runtime

Runtime requires an explicitly configured, externally pinned, trusted definition artifact mounted
read-only. It fails closed without one. The core source, knowledge, research and frozen request
references remain in private repositories. Never put a private package or credential in a frontend
build, public image layer, source map or distributable archive.

The reviewed runtime code matches backend review PR #2. Its private preservation verification
passed 99 suites / 955 tests and 3 isolated MongoDB suites / 14 tests, without reference regeneration.
The new core build reproduces all executable artifact file digests; only deterministic manifest
serialization changes its pin. This does not claim identical live model-generated answers.

## Still blocked before any public release

- Semantic review of legacy identifiers, schemas, orchestration rules and technical documentation.
- Complete configured runtime integration, contract and end-to-end acceptance.
- Fully configured HTTP, CLI, OpenAPI, image and integrated frontend/backend acceptance.
- Final scan of all distribution commits, assets, credentials and private-content boundaries.
- Owner review and explicit publication authorization. No merge or visibility change is authorized.

Keep original and review repositories private. Do not merge/cherry-pick their commits into this
repository. Port only reviewed changes and repeat privacy/preservation checks.

The owner accepted the local authenticated chat test. This release candidate excludes the archived tooling from every imported commit; the intermediate review repositories remain private.
