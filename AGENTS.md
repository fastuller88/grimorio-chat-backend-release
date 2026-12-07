# Repository guidance for AI-assisted development

## Scope and evidence

Read README.md and the relevant architecture, operation and verification documents before editing.
Treat code, contracts and test results as evidence. Keep changes focused and document material
limitations. Use English for repository content. Follow the owner's current instructions.

## Privacy and preservation

Keep credentials, private definition implementations, authored identity/knowledge, research and
conversation/request captures out of this repository and its Git history. Never log tokens,
message bodies, memory or provider requests. Use synthetic data for ordinary automated tests.
Do not regenerate private reference baselines to make a behavioral change appear equivalent.

## Backend boundaries

Preserve owner-scoped authorization and persistence, idempotency, request ordering and response
lifecycle contracts. Keep domain/application rules behind ports; infrastructure implements them.
The injected artifact is trusted server code verified before application imports. Do not add a
silent fallback, private implementation copy or unreviewed provider request transformation.

## Verification

Use `pnpm validate` for public distribution checks. Runtime unit, integration, contract and e2e
commands require an explicitly configured trusted definition. Run the affected suites when behavior
changes; report which were executed. Docker-backed checks use isolated data. Live provider calls
are not part of routine validation. Documentation-only changes need link, diagram, format and
privacy checks, not an invented claim that all runtime suites were rerun.

## Review

Work on a review branch. Describe the resulting behavior, evidence and limitations in the PR.
Do not import commits from original private histories. Do not merge or change visibility without
the owner's authorization. Repository guidance is a review aid; it does not replace tests or
maintainer judgment.
