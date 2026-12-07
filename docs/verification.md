# Verification strategy

The application separates unit, database integration, HTTP contract and end-to-end checks. Integration
uses disposable MongoDB instances; normal test execution replaces external identity and model calls
with controlled doubles. Provider credentials and production data are unnecessary for these tests.

Verify ownership rejection, stable retry identifiers, conflicting reuse, response cancellation,
stream interruption, durable recovery and persisted completion. Contract tests compare the exposed
HTTP surface against the reviewed OpenAPI description.

Definition preservation adds private checks at the provider SDK boundary: compare complete request
bodies, message order, exact text, parameters, auxiliary calls and resulting effects against frozen
references. Do not regenerate references to accept extraction differences. Generative responses from
independent live calls are not promised identical by this method.

Private evaluations may read original documents and conversation fixtures. Those dependencies are supplied from the private archive through local ignored mounts, preserving
the existing paths and exact input bytes. The mounts must not enter Git or build artifacts.
The neutral documentation set intentionally does not contain those corpora or raw captures.

Public validation and injected runtime verification are deliberately separate. The reviewed
distribution passes compilation, privacy, lint/format and synthetic boundaries. With the trusted
artifact, 50 runtime unit suites / 264 tests pass. The independent private preservation workspace
passes 955 tests against unchanged references. A live local application verifies the active
profile against the frozen profile before reporting readiness. User authentication and a manual
conversation remain necessary to accept the configured end-to-end deployment.
