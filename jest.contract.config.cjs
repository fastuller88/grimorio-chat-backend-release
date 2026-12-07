const base = require('./jest.base.cjs');

module.exports = {
  ...base,
  displayName: 'contract',
  testMatch: ['<rootDir>/test/contract/**/*.contract-spec.ts'],
};
