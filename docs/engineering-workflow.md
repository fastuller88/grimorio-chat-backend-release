# Engineering workflow and AI-assisted development

The project combines explicit design constraints with testable changes. AI assistance is guided
by repository context and reviewed results; product and architectural decisions remain intentional.
The distribution's [AGENTS.md](../AGENTS.md) gives tools a neutral, versioned starting point.

## From product intent to a reviewed change

1. Identify the user flow, ownership boundary and expected failure/recovery behavior.
2. Inspect the relevant modules and contracts. Record a significant architectural decision with
   alternatives and consequences when it changes a lasting boundary.
3. Implement a focused change with typed interfaces and a clear verification scope.
4. Exercise success, authorization, retry and failure cases at the appropriate layer.
5. Update documentation and review the diff, privacy boundary and observed test results.

## Task-specific review skills

The original development workspace organized reusable instructions in `AGENTS.md` and
`.agents/skills/<name>/SKILL.md`. Review areas included architecture, vertical feature delivery,
API contracts, test design, architectural decisions, security/privacy and Git workflow. These are
development practices, not model inference tools or capabilities of the assistant.

This distribution carries the neutral repository guidance and this explanation. It does not ship
the original private skill collection, research workspace or evaluation corpus, and it does not
claim that an automated agent enforces every architectural rule.

## Patterns with a practical purpose

- **Ports/adapters and constructor injection:** isolate use cases from database, identity and
  model-provider integrations while retaining a single deployable backend.
- **Owner-scoped repositories:** make ownership part of data access rather than relying only on
  controller checks or opaque identifiers.
- **Durable state and idempotency:** keep retries and interruptions from becoming duplicate work.
- **Versioned injected behavior:** separate assistant-specific policy from runtime infrastructure;
  verify trusted artifacts before loading executable code.
- **Private characterization tests:** preserve complete prepared requests against frozen references
  during extraction. Request identity is a measurable constraint, not a promise of identical live text.

Public validation checks compilation, style, privacy and synthetic contract behavior. Runtime
suites require an explicit compatible definition; the original preservation suite remains private.
Local manual acceptance complements those checks. A passing subset is never described as full
CI, deployment certification or a complete security audit.
