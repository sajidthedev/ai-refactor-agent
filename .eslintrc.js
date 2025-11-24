module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
  rules: {
    // General rules
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
    'prefer-const': 'error',
    'no-var': 'error',
    'object-shorthand': 'error',
    'prefer-template': 'error',
    'no-duplicate-imports': 'error',

    // Code quality
    complexity: ['warn', 15],
    'max-depth': ['warn', 4],
    'max-lines-per-function': ['warn', { max: 100, skipComments: true }],
    'max-params': ['warn', 5],
  },
  ignorePatterns: [
    'dist/',
    'node_modules/',
    '.next/',
    '.nuxt/',
    'coverage/',
    '*.min.js',
    'public/',
    '.output/',
    // Only ignore root-level files, not the whole apps directory
    'dev.js',
  ],
};
