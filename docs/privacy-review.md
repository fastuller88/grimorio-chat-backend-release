# Compatibility contract privacy review

Status: private draft review only. Do not merge or change repository visibility.

## Findings and changes

Generated declaration initializers retained private prose even after an earlier pass widened
long literal types. The current tree removes declaration initializers and widens private value,
content, model and limit literals. This correction does not remove those values from older Git
commits or PR diffs. The review repository must remain private.

A TypeScript AST guard checks every compatibility declaration. Its regression tests cover short
and long strings, numeric settings, content/model fields, enum initializers and expressions.
The guard reports locations and rule names, never matched text. Structural discriminators and
numeric protocol schema versions are retained intentionally.

Context selection, native-history and memory-read limits are now obtained from a separate
injected runtime-context-settings module. The private artifact retains the original values and
frozen objects; the public runtime does not introduce alternate defaults. Original implementation
sources and request reference manifests were not edited or regenerated.

Loader failures expose a stable error code instead of manifest parse excerpts or local paths.
The loader verifies a trusted, externally pinned artifact; this is not a sandbox for untrusted
JavaScript. Deploy the artifact read-only.

## Verification scope

- Full backend compilation without the private package installed.
- 39 synthetic contract/loader tests, including malformed-manifest error redaction.
- 13 declaration privacy tests; zero findings in compatibility declarations.
- Private request regression: 99 suites / 955 tests pass with the new artifact.
- ESLint with zero warnings and repository formatting pass.
- Private overlap audit: 134 extracted prose literals, zero literal matches in scanned source,
  tests and scripts. This bounded comparison is not a full secrets or semantic privacy audit.
- Original worktree guard: 837 files unchanged; both frozen request manifests unchanged.

## Required before public distribution

1. Review legacy identifiers, API schemas, orchestration rules, comments and technical documents
   for proprietary meaning that literal scanning cannot detect. Compilation independence is not
   the same as complete conceptual independence.
2. Research commands are now separated into the private archive with exact source hashes and
   their original command map. Public validation and explicitly injected runtime validation are
   distinct; preserve both layers and do not mistake compilation for operational acceptance.
3. Complete configured HTTP, CLI, OpenAPI, browser and final image acceptance. The neutral demo
   tests boundaries but is not yet a complete application deployment.
4. The private core now contains the verified sources, active assets and reproducible build.
   Preserve its private visibility; complete archive backup verification separately.
5. Scan the final distribution and all reachable history, tags, release assets and generated
   files for credentials and private material. Older review commits contain private declarations.
   A clean latest commit does not make this review history suitable for publication.
6. The owner selected fresh distribution history. This repository uses that strategy; originals
   and review histories remain private. Visibility changes need a later instruction.

The technical compatibility identifiers are a migration boundary, not a published description of
an assistant identity. No claim of public-release readiness is made by this review.
