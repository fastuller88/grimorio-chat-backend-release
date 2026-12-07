# Grimorio · Assistant Runtime

**An AI assistant whose continuity, memory and interaction are shaped by an explicit behavioral core.**

Grimorio explores how an assistant can carry context across interactions while keeping its behavior
configurable and its data boundaries clear. It brings together conversation state, contextual
memory, model execution and a responsive web experience. The goal is a coherent, evolving product
whose behavior can be inspected and tested as deliberately as its infrastructure.

This repository implements the server runtime. **Sabio is the private assistant definition used by
the project**: it supplies the identity, authored instructions, behavioral policies and knowledge.
Those assets are provisioned separately. The runtime owns authentication, user isolation,
persistence and execution; the browser never receives the private core.

## Architecture

```mermaid
flowchart LR
  Web[React web client] -->|Bearer REST and SSE| API[API and ownership checks]
  Identity[Clerk] -->|Session verification| API
  subgraph Runtime[Grimorio backend · NestJS]
    API --> Conversations[Conversation and response lifecycle]
    Conversations --> Context[Context and memory orchestration]
    Context --> Transport[Model transport adapter]
    Loader[Verified artifact loader] --> Context
  end
  Core[Private Sabio core] -->|Pinned server artifact| Loader
  Knowledge[Private knowledge assets] -->|Read-only provisioning| Context
  Conversations <--> DB[(MongoDB)]
  Context <--> DB
  Transport -->|Prepared requests| Model[OpenAI]
```

The backend is a **modular monolith with ports and adapters**. Domain and application code describe
use cases; infrastructure provides MongoDB, identity and model integrations. Constructor injection
and typed contracts make those boundaries explicit without distributing the system into services.

## What configuration changes

| Concern                  | Controlled by                                                              |
| ------------------------ | -------------------------------------------------------------------------- |
| Identity and interaction | The injected definition and its supported profile                          |
| Context composition      | Definition policies, permitted history and selection limits                |
| Memory                   | Supported modes, eligibility checks and persistence permissions            |
| Model execution          | Server configuration, allowlists, transport limits and definition bindings |
| Knowledge                | Separately provisioned, versioned private reference assets                 |

These controls work together: changing a model alone does not reproduce the assistant. Memory can
be disabled, evaluated in shadow mode or allowed controlled candidate writes, subject to the
selected profile and safety checks. Capabilities are not all enabled by default. A compatible core
can evolve behind the contract; it is **trusted server code**, not an arbitrary user-uploaded plugin
or a promise of live persona switching.

## Engineering highlights

- **Reliable interaction:** durable response states, idempotent submissions, cancellation and
  authenticated streaming; persistent state remains authoritative after a connection drops.
- **Data ownership:** owner-scoped repository operations, explicit authorization and cross-user
  rejection tests across conversations, memory and media.
- **Controlled memory processing:** bounded work, eligibility checks and optional outbox delivery
  support controlled processing without making experimental memory behavior universal.
- **Behavior-preserving extraction:** frozen private references compare complete provider requests,
  message order and parameters. Packaging changes must not silently change those requests.
- **Operational boundaries:** environment validation, structured logging, health/readiness checks,
  OpenAPI contracts and a non-root Docker runtime.

**Stack:** TypeScript · Node.js 24 · NestJS 11 · MongoDB/Mongoose · Clerk · OpenAI SDK · REST/SSE ·
Jest · Testcontainers · OpenAPI · Docker.

## Build and run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm validate
```

The full backend compiles with public dependencies. Running the assistant additionally requires
MongoDB, identity/model credentials, a compatible private core and its required knowledge assets:

```dotenv
ASSISTANT_DEFINITION_PATH=/opt/assistant-definition
ASSISTANT_DEFINITION_MANIFEST_SHA256=<verified-manifest-digest>
```

The loader verifies the manifest pin and file inventory before installing the bindings. Missing or
invalid definitions stop startup; there is no silent substitute personality. Mount private code
and assets read-only and keep them out of the application image. See [operations](docs/operations.md)
and the [definition boundary](docs/definition-boundary.md) for deployment responsibilities.

## Delivery and development tooling

MCP-connected GitHub and browser tools support repository review and local verification; they
operate outside the assistant runtime. The original backend GitHub Actions pipeline stages fast
PR checks, extended integration/API/Bruno checks, artifact generation, a maintainer approval gate
and post-merge build verification.

The application has a multi-stage, non-root Docker runtime. The private core and knowledge are
provisioned separately from the image. The inspected pipeline validates changes; it does not yet
prove automated production delivery, and its workflows have not been transferred to this release.

See [MCP, pipeline and deployment](docs/delivery-pipeline.md) for diagrams, verified mechanisms and
the distinction between the original setup and the separated release.

## Development and verification

The project uses repository instructions and focused review practices to guide AI-assisted work:
architecture boundaries, privacy, API contracts, tests and reviewable changes. The neutral
[AGENTS.md](AGENTS.md) records the distribution rules; the
[engineering workflow](docs/engineering-workflow.md) explains the practices and their scope.

`pnpm validate` checks compilation, style, declaration privacy and synthetic contract behavior.
The `test:runtime:*` suites require an explicitly injected definition; private preservation tests
remain separate. Exact request equivalence does not guarantee identical text from independent model
calls. See [verification](docs/verification.md).

Explore the [architecture](docs/architecture.md), [API](docs/api.md),
[message flow](docs/message-flow.md), and
[web client](https://github.com/fastuller88/grimorio-chat-frontend-release/tree/review/release-candidate).

_Release candidate under private review. The core and research remain private; this documentation
contains neither the assistant's knowledge nor its identity instructions._
