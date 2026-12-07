export declare const SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_ID: string;
export declare const SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_VERSION: string;
export declare const SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE_STATUS: string;
export declare const SABIO_OSTAR_HISTORICAL_KERNEL_ARTIFACTS: readonly (
  | Readonly<{
      kind: 'approved_foundation';
      id: 'sabio-approved-foundation-v1';
      version: '1.0.0';
      contentHash: string;
    }>
  | Readonly<{
      kind: 'stable_identity';
      id: 'sabio-context-identity-v1';
      version: '1.0.0';
      contentHash: string;
    }>
  | Readonly<{
      kind: 'conversation_policy';
      id: 'context-convivencia-policy';
      version: '1.0.12';
      contentHash: string;
    }>
  | Readonly<{
      kind: 'voice_examples';
      id: 'sabio-voice-examples-v1';
      version: '1.4.0';
      contentHash: string;
    }>
)[];
export declare const SABIO_OSTAR_HISTORICAL_KERNEL_CANDIDATE: Readonly<{
  id: 'sabio-ostar-context-v1-historical-kernel';
  version: '1.0.0';
  status: 'experimental_not_active';
  selectableByEnvironment: false;
  ostarContextSource: 'sabio-ostar-context-v1';
  historicalKernel: readonly (
    | Readonly<{
        kind: 'approved_foundation';
        id: 'sabio-approved-foundation-v1';
        version: '1.0.0';
        contentHash: string;
      }>
    | Readonly<{
        kind: 'stable_identity';
        id: 'sabio-context-identity-v1';
        version: '1.0.0';
        contentHash: string;
      }>
    | Readonly<{
        kind: 'conversation_policy';
        id: 'context-convivencia-policy';
        version: '1.0.12';
        contentHash: string;
      }>
    | Readonly<{
        kind: 'voice_examples';
        id: 'sabio-voice-examples-v1';
        version: '1.4.0';
        contentHash: string;
      }>
  )[];
}>;
