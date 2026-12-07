module.exports = {
  setupFiles: ['<rootDir>/test/setup-runtime-definition.ts'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/openapi/generate-openapi.ts'],
  coverageDirectory: 'coverage',
  modulePathIgnorePatterns: ['<rootDir>/.worktrees/'],
  testEnvironment: 'node',
};
