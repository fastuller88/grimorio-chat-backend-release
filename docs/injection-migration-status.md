# Injected context and memory implementation — private review

## What changed

All 82 previously package-linked compatibility modules now resolve exact exports from a server
binding registry. Structural compatibility declarations live in the runtime tree, so application
compilation has no private npm or filesystem dependency. The private code remains external.
The injected functions/classes/objects are not replaced with stubs or rewritten algorithms.
Two previously migrated neutral error classes remain runtime-owned.

Nest resolves request preparation through the definition facade. Existing owner-filtered reads,
context orchestration, memory effects, persistence and API code retain their behavior. The main
entry point validates and installs the artifact before importing AppModule. Missing/invalid
artifacts prevent startup without logging their contents. The registry is installed once.

## Deployment configuration

```dotenv
ASSISTANT_DEFINITION_PATH=/opt/assistant-definition
ASSISTANT_DEFINITION_MANIFEST_SHA256=<externally-pinned-manifest-sha256>
```

The artifact contains existing compiled implementations and a manifest with contract version,
file digests and module entry points. The loader validates the external manifest pin, every file,
contained paths, symlinks, missing/extra files and contract compatibility before importing code.
Deploy it read-only and preserve existing profile and active-asset settings. It is trusted server
code, not a sandbox. The artifact and corpus are excluded from the public image build context.
No runtime download, demo fallback or credential provisioning is introduced here.

## Verification

- Complete backend TypeScript check and Nest build with only public dependencies.
- 39 neutral boundary and loader/fail-closed tests; 13 declaration privacy guard tests.
- ESLint (zero warnings), Prettier, full TypeScript check and Nest build pass.
- Private verification copy loading the pinned artifact: 99 suites / 955 unit tests pass, including
  unchanged frozen requests and exact binding-export identity checks.
- Original guarded worktrees and private sources remain unchanged; references were not regenerated.
- Three focused isolated MongoDB integration suites pass: 14 tests covering memory persistence,
  conversation context and user-message outbox/idempotency.

## Important remaining release work

The compatibility ABI is deliberately transitional. It retains legacy schema and profile names.
Declaration initializers, private constant values and content/model/limit literal types have
been removed or widened. A TypeScript AST guard rejects their reintroduction. Schema protocol
versions and structural discriminators remain. This is not a complete semantic privacy
certification. See [privacy review](privacy-review.md) before any release.

The explicit neutral demo currently tests boundaries; it is not yet a complete bootable demo
of every legacy context and memory capability. Generic tests that exercise legacy capabilities
need a configured definition; the private preservation suite and corpus are intentionally not
included. Research tools and their original command map have been archived privately. Public
validation covers compilation and synthetic boundaries; runtime unit/integration/contract/e2e
commands explicitly require the private artifact. Full operational acceptance is not implied.

The fixture CLI and OpenAPI generator now load the definition before importing AppModule.
OpenAPI generation requires an explicit OPENAPI_MONGODB_URI; it no longer defaults to a local
database. Their full operational acceptance, HTTP/browser integration, final Docker image
testing and historical publication sanitation remain required. This PR stays
private and draft. It does not modernize the model, change the current deployment, merge code,
rewrite original history or authorize publication.
