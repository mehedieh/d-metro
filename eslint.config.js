const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'android/*', 'admin/*', 'supabase/functions/*', 'scripts/*'] },
  { rules: { 'import/no-unresolved': 'off', 'import/extensions': 'off' } },
]);
