// Plain JS so Jest needs no ts-node to read its config.
/** @type {import('jest').Config} */
const config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/unit/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  transformIgnorePatterns: [
    '/node_modules/(?!jose|@prisma)/',
  ],
  setupFiles: ['dotenv/config', '<rootDir>/tests/unit/guard-test-db.ts'],
};

module.exports = config;
