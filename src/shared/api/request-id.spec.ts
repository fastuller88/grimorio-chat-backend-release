import { resolveRequestId } from './request-id';

describe('resolveRequestId', () => {
  it('preserves a valid client request identifier', () => {
    expect(resolveRequestId('client-request_123')).toBe('client-request_123');
  });

  it('replaces an unsafe request identifier', () => {
    expect(resolveRequestId('contains spaces and secrets')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
