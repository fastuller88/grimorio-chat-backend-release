# Security boundaries

See [Security boundaries](../security.md). Repository instructions and the Git workflow remain authoritative for required checks and maintainer approval.

## Definition contract trust boundary

Definitions are trusted server code selected by the composition root. HTTP callers cannot supply
an implementation or authorize demo selection. Package/version checks prevent accidental binding
mismatch but do not authenticate artifact bytes. A filesystem loader is not implemented; future
loading must check a trusted digest and contained paths before executing code. Definition requests,
configuration, prompts and results remain sensitive and must never enter logs or public errors.
