export declare const SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_ID: string;
export declare const SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_VERSION: string;
export declare const SABIO_OSTAR_NATURAL_POLICY_CANDIDATE_STATUS: string;
export declare const SABIO_OSTAR_NATURAL_POLICY_ARTIFACTS: readonly (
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
      id: 'sabio-natural-conversation-policy-v1';
      version: '1.0.0';
      contentHash: string;
    }>
)[];
export declare const SABIO_OSTAR_NATURAL_POLICY_CANDIDATE: Readonly<{
  id: 'sabio-ostar-context-v1-natural-policy';
  version: '1.0.0';
  status: 'experimental_not_active';
  selectableByEnvironment: false;
  ostarContextSource: 'sabio-ostar-context-v1';
  kernel: readonly (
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
        id: 'sabio-natural-conversation-policy-v1';
        version: '1.0.0';
        contentHash: string;
      }>
  )[];
}>;
