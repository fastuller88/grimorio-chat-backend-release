# MCP-assisted development and delivery

## MCP in the engineering workflow

Model Context Protocol (MCP) integrations support development and inspection. They are separate
from the assistant's inference path: the shipped application does not invoke development MCP
servers to construct a reply or load its private identity.

| Integration                    | Evidence and role                                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub tools                   | Used during this review to inspect repositories, prepare changes and manage private draft PRs.                                            |
| Browser/computer-use tools     | Used to inspect the local interface, follow authentication and observe the owner-led conversation test.                                   |
| OpenAI documentation connector | Configured in the development environment for documentation lookup; configuration alone is not evidence of a project-specific invocation. |
| Render connector               | Configured in the development environment; this does not establish a currently deployed service or an automated production release.       |

Connector credentials, local MCP configuration, private tool output and access tokens are not
shipped with the application. Repository instructions and task-specific review practices guide
how tools are used; a tool connection is not a substitute for evidence or approval.

## The original GitHub Actions pipeline

The inspected backend workspace contains three workflow definitions: `ci.yml`,
`manual-approval.yml` and `post-merge.yml` under `.github/workflows/`. They describe staged quality
checks for PRs targeting `develop` and `master`:

```mermaid
flowchart TD
  PR[Pull request] --> Fast[Commit and branch policy · format · lint · types · unit tests]
  PR --> Status{Ready for review?}
  Status -->|Yes| Full[Policy · MongoDB integration · API contract · end-to-end tests]
  Status -->|Yes| Artifacts[OpenAPI generation and Bruno acceptance reports]
  Fast --> Gate[Aggregate validation gate]
  Full --> Gate
  Artifacts --> Gate
  Status -->|Yes| Approval[Maintainer checklist tied to PR head]
  Gate --> Review[Maintainer review]
  Approval --> Review
  Review -->|Authorized merge| Merge[develop or master]
  Merge --> Smoke[Post-merge typecheck and build]
```

Draft PRs receive faster feedback; the extended jobs and approval checklist are gated on review
readiness. The final job requires the validation dependencies to succeed. Runs use frozen pnpm
dependencies and a pinned Node version, read-only repository permissions and concurrency
cancellation. OpenAPI and Bruno reports are uploaded as review artifacts.

**This is CI and post-merge verification, not an observed production deployment workflow.**
The inspected jobs contain no image publication, service rollout or production promotion step.
Their presence documents the original engineering setup, not a claim that every historical run
passed. The release repositories do not currently include these workflow files: private research
and preservation checks need a deliberate split before the workflow can be transferred.

## Deployment boundaries

The backend Dockerfile uses multiple stages, Node 24, pinned pnpm, production dependencies and a
non-root runtime user. The checked-in Compose file provides a development MongoDB service with a
persistent volume and health check; it is not a production deployment definition.

The separated application builds without the private core. An actual deployment must provision
its trusted executable artifact, external manifest pin and read-only knowledge assets separately.
MongoDB connectivity, server credentials, allowed browser origins and the supported profile are
operational configuration. The private core must not enter a public image layer or build artifact.

```mermaid
flowchart LR
  Source[Reviewed runtime source] --> Build[Multi-stage Docker build]
  Build --> Image[Application image · non-root]
  Image --> Runtime[Configured backend instance]
  Private[Private core and knowledge] -->|Read-only provisioning| Runtime
  Secrets[Server secrets and profile configuration] --> Runtime
  Runtime --> DB[(MongoDB)]
  Runtime --> Health[Health and readiness verification]
```

The diagram describes the deployment contract, not an automated rollout already implemented in
GitHub. Historical notes refer to Render for the backend, but a currently active remote revision
and configuration were not verified. Local authenticated operation with the injected core was
verified and manually accepted by the owner.

## Current verification commands

`pnpm validate` covers the public distribution checks. `test:runtime:*` commands require an explicit
trusted definition, and the private request-preservation suite stays outside the release tree.
Read [operations](operations.md) for credentials, asset and index responsibilities. Production
image acceptance, registry publication and service promotion must be verified separately before
claiming an end-to-end automated delivery pipeline.
