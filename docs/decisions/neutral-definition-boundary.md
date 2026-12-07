# Typed neutral definition boundary

Status: Implemented; operational acceptance in progress

## Context

The original runtime imported a private implementation through compatibility modules.
Removing only the package dependency would have broken compilation. Copying generated declarations
could also disclose literal identity content. An independent contract is needed before consumers
can be migrated safely.

## Decision

Introduce a dependency-free generic server contract, explicit package/version selection, and an
exact-object request forwarding boundary. Provide a synthetic demo with opt-in selection.
Keep existing production composition and private implementations unchanged during this stage.

## Alternatives considered

- Copy private implementations or declarations: risks disclosing content and duplicates behavior.
- Replace imports with empty stubs: compiles misleadingly while silently removing behavior.
- Redesign every provider request into a generic DTO: risks changing order, optional fields,
  whitespace, transport options and provider semantics.
- Retain the current private dependency: valid for the private distribution but prevents a
  standalone public build.

## Consequences

The contract can be built and tested independently. Concrete adapters retain their existing types.
The full backend now compiles through structural contracts and injected bindings. The composition
root uses the trusted loader; private regression checks preserve frozen requests. Configured
end-to-end acceptance and final publication review remain separate requirements.
