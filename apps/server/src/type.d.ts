declare module '@payloadcms/storage-s3' {
  // Fallback module declaration for editor/tooling environments where
  // `moduleResolution: "Bundler"` fails to resolve the package exports.
  // The package does ship types, so this is primarily to avoid TS2307 noise.
  export const s3Storage: any
}

declare module '@payloadcms/db-postgres' {
  // Fallback module declaration for editor/tooling environments where
  // `moduleResolution: "Bundler"` fails to resolve the package exports.
  // The package does ship types, so this is primarily to avoid TS2307 noise.
  export const postgresAdapter: any
  export const sql: any
  export type MigrateUpArgs = any
  export type MigrateDownArgs = any
}
