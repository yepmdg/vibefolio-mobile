/**
 * Unit tests cover the pure logic in src/lib (Flex XML parsing, regime
 * classification, Yahoo response parsing) and run in a plain Node
 * environment — no native modules or React Native runtime required.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src/lib'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: {
    '^.+\\.(t|j)sx?$': [
      'babel-jest',
      {
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          '@babel/preset-typescript',
        ],
      },
    ],
  },
};
