# Neutral definition contract — integration in progress

The contract and synthetic demo compile without a definition package, framework,
knowledge corpus, or private runtime dependency. The core contract has no runtime dependencies;
the transport check also compiles the existing public OpenAI SDK adapter. The full backend now
compiles independently and its composition root loads the explicitly pinned artifact before imports.

## Responsibilities

`AssistantDefinition<TOptions, TProfile, TBindings>` resolves an explicitly selected profile.
Concrete adapters supply concrete existing types. The public contract contains no identity text,
profile-specific rules, defaults, profile identifiers, or policy implementation. Package version
and contract version are distinct. Selection and resolved objects pass through unchanged.

The `RequestBinding` and `ProviderExecutor` boundary forwards the exact prepared request and
transport options objects. It does not clone, serialize, normalize whitespace, insert metadata,
change history, retry calls, or replace failed results. The caller still owns authentication,
owner-filtered data access, persistence, streaming, cancellation and execution of provider calls.
This helper covers a single prepared provider call; it does not implement auxiliary-call or
persistence orchestration.

```mermaid
flowchart LR
  C[Trusted server composition] --> R[Version and selection checks]
  R --> D[Injected definition]
  D --> P[Concrete profile and bindings]
  P --> B[Request boundary]
  B --> E[Provider executor]
  N[Explicit synthetic demo] --> R
```

The demo has one explicit profile, `neutral-demo`, and requires an explicitly supplied model.
It is a synthetic preparation example, not a replacement personality or a production chat server.
Tests use an in-memory executor and make no network calls.

## Compatibility and trust

Missing definitions, incompatible contracts, mismatched package IDs or versions, disallowed demos,
and unknown demo profiles fail explicitly. There is no discovery, download, implicit default, or
fallback to the demo. `allowDemo` must be set by trusted server configuration, never by an HTTP user.

This interface accepts trusted, statically wired server code. Version checks are **not** artifact
integrity checks and this is not a sandbox. The separate filesystem loader verifies an externally
pinned manifest, every file digest, contained paths, symlinks, extra files and supported contract
before importing executable code. Do not use it to load arbitrary uploads.

The public contract uses generics so existing concrete request, profile and binding types need not
be transformed into a new DTO. Passing a type parameter does not prove compatibility: each actual
adapter must also pass the private preservation suite against unchanged frozen references.

## Checks

```sh
pnpm build:definition-contract
pnpm test:definition-contract
```

These checks compile the contract, demo, model router and stream adapter with public dependencies.
`pnpm validate` also checks full compilation, privacy, formatting and lint. Runtime tests are
separate and require a trusted injected artifact; no missing private dependency is silently replaced.
The synthetic demo is not a fully configured application deployment.

## Connected transport consumers

`SelectableLanguageModelAdapter<TInput>` now uses neutral routing and streaming ports. Its concrete
input type is inferred from adapters, retaining extra definition fields without inspecting them.
The allowlist, default selection, model forwarding and unavailable-provider errors are unchanged.

`OpenAIResponseStreamAdapter<TInput>` accepts a typed request binding. The definition prepares the
complete SDK body and transport options; the adapter forwards those exact objects and retains the
existing response-event normalization, cancellation, completion metadata and error mapping.

The historical `OpenAILanguageModelAdapter` is temporarily a compatibility wrapper around this
transport, preserving its constructor and existing request composition. It resolves the private
implementation through the injected registry and structurally typed compatibility declarations.
The legacy language-model facade re-exports the neutral error classes so exception checks share
one constructor across migrated consumers.

Thirty-nine focused tests cover the contract, demo, routing, request forwarding, stream events,
missing completion, errors, cancellation, and failed selection without fallback. A private
verification copy separately runs existing request-reference tests against the modified adapters.
The original private working tree and frozen files are not edited.
