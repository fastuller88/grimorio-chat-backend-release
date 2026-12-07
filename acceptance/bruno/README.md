# Bruno acceptance collection

This OpenCollection is the executable acceptance record for delivered Grimorio phases. Open this directory in Bruno or run it through the repository script:

```bash
pnpm test:acceptance
```

The script builds the backend, starts an isolated MongoDB Testcontainer and application process, executes every request in sequence using Bruno Safe Mode, writes JSON/JUnit/HTML reports under the ignored `artifacts/bruno/` directory, and cleans up both processes.

## Phase update rule

Every product phase or materially changed public workflow must, before acceptance:

1. add or update its versioned folder under this collection;
2. cover the phase's user-visible success path and material negative/security behavior;
3. avoid secrets, real user data, live providers, and environment-specific values;
4. execute `pnpm test:acceptance` after unit, integration, contract, and e2e suites;
5. attach the generated reports in CI and summarize the result in the PR;
6. leave the maintainer approval checkbox unchecked for manual review.

Bruno acceptance complements the lower-level regression suites. It does not replace or justify skipping any of them.

Delivered folders cover the public chat boundary only: Phase 1 health/readiness, Phase 2 isolated conversations, Phase 3 durable assistant responses with SSE, ownership, idempotency, and cancellation, Phase 4 provider-neutral response behavior, Phase 4.1 proof that internal usage accounting does not leak through REST or SSE, and Phase 7 mobile conversation reads. Memory and shared knowledge are internal capabilities verified through unit and integration tests, not Bruno HTTP workflows. Acceptance always uses synthetic content and the deterministic local adapter and never sends content or credentials to a live provider.
