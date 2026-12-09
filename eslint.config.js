// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Built or generated files: dist (web export), server/dist (compiled server),
    // android and ios (made by `npx expo prebuild`, never edited by hand).
    ignores: ['dist/*', 'server/dist/*', 'android/*', 'ios/*'],
  },
]);
