module.exports = {
  root: true,
  extends: ['../../packages/config/eslint/base.cjs'],
  ignorePatterns: [
    'src/migrations',
    'src/payload-generated-schema.ts',
    'src/payload-types.ts',
  ],
  overrides: [
    {
      files: ['src/**/*.{ts,tsx}', 'next-env.d.ts'],
      extends: ['../../packages/config/eslint/next.cjs'],
    },
  ],
}
