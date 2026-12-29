import { defineConfig } from 'drizzle-kit';

// Used by `npm run db:generate`, which writes a migration after schema.ts changes.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
