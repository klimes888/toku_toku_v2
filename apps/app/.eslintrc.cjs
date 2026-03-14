module.exports = {
  root: true,
  extends: ['../../packages/config/eslint/base.cjs'],
  overrides: [
    {
      files: ['src/**/*.{ts,tsx}', 'next-env.d.ts'],
      extends: ['../../packages/config/eslint/next.cjs'],
    },
  ],
}
