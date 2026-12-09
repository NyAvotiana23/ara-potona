import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'android', 'ios', 'node_modules', 'public', 'scripts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: { globals: globals.browser },
    rules: {
      // Never log memory content: console allowed only for warn/error via errorHandler.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // UI must go through repositories, never the DB driver.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@capacitor-community/sqlite'],
              message: 'Use src/infrastructure/database instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/infrastructure/database/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  prettier,
);
