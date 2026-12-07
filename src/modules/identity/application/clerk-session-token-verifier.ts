export const CLERK_SESSION_TOKEN_VERIFIER = Symbol('CLERK_SESSION_TOKEN_VERIFIER');

export interface ClerkSessionTokenVerifier {
  verify(token: string): Promise<{ ownerId: string }>;
}
