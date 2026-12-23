import astro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';
export default [
  { ignores: ['dist/', '.vercel/', '.astro/', '.data/', 'uploads/', 'node_modules/', 'test-results/', 'playwright-report/'] },
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] } },
];
