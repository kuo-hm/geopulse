import { defineConfig } from 'drizzle-kit';

try {
  process.loadEnvFile?.('.env');
} catch {}
try {
  process.loadEnvFile?.('../.env');
} catch {}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://geopulse:geopulse_secret@localhost:5432/geopulse',
  },
});
