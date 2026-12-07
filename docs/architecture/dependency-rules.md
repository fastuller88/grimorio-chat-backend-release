# Dependency rules

Business modules use `domain`, `application`, `infrastructure`, and `api` only when each layer has immediate content.

## Required

- Domain is framework- and persistence-independent.
- Application use cases depend on domain and declared ports.
- Infrastructure adapters implement application ports.
- API controllers translate validated DTOs into use-case inputs and map outputs.
- Persistence documents are mapped to domain entities explicitly.
- Every personal-data repository method requires `ownerId`.
- Cross-module work uses public application interfaces.

## Prohibited

- NestJS, Mongoose, HTTP, or provider SDK imports in domain.
- Business rules in controllers or schemas.
- Mongoose documents returned from application use cases.
- Generic base repositories, entities, result wrappers, or shared abstractions without two concrete consumers.
- Circular module dependencies or `forwardRef` as a design shortcut.
- Raw provider structures in public API contracts.

Architecture tests may be introduced when multiple business modules exist. Until then, reviews and targeted import tests enforce these rules.
