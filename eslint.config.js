import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: [
      '**/dist',
      '**/node_modules',
      '**/.venv',
      'prototipo',
      'docs',
      'test-results',
      'playwright-report',
    ],
  },
  ...tseslint.configs.strict,
  { files: ['apps/web/**/*.tsx'], ...hooks.configs.flat.recommended },
  {
    // O núcleo não conhece React, rede nem navegador.
    files: ['packages/core/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['react', 'react-*', 'node:*', 'fastify', 'pg', 'dexie', '@lichess-org/*'] },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'fetch',
        'localStorage',
        'indexedDB',
        'process',
      ],
    },
  },
);
