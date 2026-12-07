# Distribution status

The backend builds with public dependencies and loads a separately pinned private definition at
runtime. The distribution has independent Git history and remains private for review.

`pnpm validate` runs the public distribution checks: declaration privacy, formatting, lint, full
compilation and synthetic contract/loader tests. `pnpm test:runtime:unit` and the runtime integration,
contract and e2e commands require ASSISTANT_DEFINITION_PATH and
ASSISTANT_DEFINITION_MANIFEST_SHA256. They never silently select a private definition.

Research/evaluation scripts and their original command map are archived privately. The original
preservation suite and frozen references remain intact in the private verification workspace.
The new distribution runtime unit suite passes 50 suites / 264 tests with the reviewed artifact.

Configured browser authentication and the owner's manual conversation are the next acceptance
checks. No public-release readiness, merge or deployment authorization is implied.
