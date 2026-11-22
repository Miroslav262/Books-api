module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '..',
  testEnvironment: 'node',
  testRegex: 'test/unit/.*\\.spec\\.ts$',

  transform: {
    '^.+\\.(t|j)s$': '@swc/jest',
  },

  clearMocks: true,
};
