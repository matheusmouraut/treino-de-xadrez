import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: [
      '**/dist',
      '**/dist-servidor',
      '**/node_modules',
      '**/.venv',
      'prototipo',
      'docs',
      'test-results',
      'playwright-report',
    ],
  },
  ...tseslint.configs.strict,
  {
    // Script de uso manual, com contas em matrizes de tamanho conhecido.
    files: ['packages/motores/calibracao/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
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
