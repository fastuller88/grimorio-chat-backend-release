export declare const SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_ID: string;
export declare const SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_VERSION: string;
export declare const SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE_STATUS: string;
export declare const SABIO_OSTAR_CONVERSATIONAL_LATITUDE_ARTIFACTS: readonly (
  | Readonly<{
      kind: 'approved_foundation';
      id: 'sabio-conversational-foundation-v1';
      version: '1.0.0';
      contentHash: string;
    }>
  | Readonly<{
      kind: 'stable_identity';
      id: 'sabio-conversational-identity-v1';
      version: '1.0.0';
      contentHash: string;
    }>
  | Readonly<{
      kind: 'conversation_policy';
      id: 'sabio-conversational-latitude-policy-v1';
      version: '1.0.0';
      contentHash: string;
    }>
)[];
export declare const SABIO_OSTAR_CONVERSATIONAL_LATITUDE_CANDIDATE: Readonly<{
  id: 'sabio-ostar-context-v1-conversational-latitude';
  version: '1.0.0';
  status: 'experimental_not_active';
  selectableByEnvironment: false;
  ostarContextSource: 'sabio-ostar-context-v1';
  kernel: readonly (
    | Readonly<{
        kind: 'approved_foundation';
        id: 'sabio-conversational-foundation-v1';
        version: '1.0.0';
        contentHash: string;
      }>
    | Readonly<{
        kind: 'stable_identity';
        id: 'sabio-conversational-identity-v1';
        version: '1.0.0';
        contentHash: string;
      }>
    | Readonly<{
        kind: 'conversation_policy';
        id: 'sabio-conversational-latitude-policy-v1';
        version: '1.0.0';
        contentHash: string;
      }>
  )[];
}>;
