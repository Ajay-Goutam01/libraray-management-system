import js from '@eslint/js';
import globals from 'globals';
export default [{ ignores: ['node_modules/**', 'generated/**', 'coverage/**', '.local/**'] }, js.configs.recommended, { languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: globals.node }, rules: { 'no-console': 'error', 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } }, { files: ['scripts/**/*.js'], rules: { 'no-console': 'off' } }];
