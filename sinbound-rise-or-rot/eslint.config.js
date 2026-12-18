const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*'],
  },
  {
    rules: {
      // The codebase intentionally uses `require()` for font assets so Metro
      // can resolve them statically — that is not a lint-able offence here.
      'import/no-unresolved': 'off',
    },
  },
]);
