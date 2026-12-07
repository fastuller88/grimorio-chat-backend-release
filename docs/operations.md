# Operations and deployment

The inspected backend has a multi-stage Docker build and a non-root runtime. Development Compose
provides MongoDB with a persistent volume and health check. These are existing mechanisms; they
are not evidence that a public deployment pipeline is ready after private-package extraction.

The application compiles without a private dependency. Runtime requires an externally pinned
trusted artifact and separately provisioned read-only knowledge assets. Neither belongs in an
application image layer. Full image acceptance remains a separate release gate.

## Configuration responsibilities

| Configuration                       | Purpose                                      |
| ----------------------------------- | -------------------------------------------- |
| Database connection                 | Server-owned MongoDB access                  |
| Identity-provider secret            | Server-side session verification             |
| Model-provider credential           | Server-side inference transport              |
| Allowed browser origins             | Explicit CORS boundary                       |
| Private package pin                 | Approved code artifact version and integrity |
| Private asset root and manifest pin | Verified read-only reference assets          |

Exact authorized package identifiers and behavior settings belong in private operational records.
Examples in public documentation must not be copied from live credentials or private profiles.

Provision required database indexes before admitting production traffic when automatic index
creation is disabled. Preserve the existing unique and ownership-related constraints. Readiness
checks dependency availability; liveness is not an authorization or end-to-end behavior test.

Authorized development checkouts should use frozen dependencies and isolated databases. No startup
command in this documentation should be interpreted as bypassing the required private artifacts.
