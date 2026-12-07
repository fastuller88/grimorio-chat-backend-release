import type { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment';
import { DevelopmentChatGuard } from './development-chat.guard';

describe('DevelopmentChatGuard', () => {
  it.each([
    ['development', 'development', true],
    ['test', 'development', false],
    ['production', 'disabled', false],
    ['development', 'disabled', false],
  ] as const)(
    'allows only development with development identity',
    (nodeEnv, identityMode, allowed) => {
      const config = {
        get: jest.fn((key: keyof Environment) => (key === 'NODE_ENV' ? nodeEnv : identityMode)),
      } as unknown as ConfigService<Environment, true>;
      const guard = new DevelopmentChatGuard(config);
      if (allowed) expect(guard.canActivate({} as never)).toBe(true);
      else expect(() => guard.canActivate({} as never)).toThrow('Not Found');
    },
  );
});
