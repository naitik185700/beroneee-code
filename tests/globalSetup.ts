import { execSync } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';

/** Spins up an isolated embedded Postgres on its own port, applies migrations, tears down after. */
const PORT = 54330;
const DIR = '.pgdata/test';
let pg: EmbeddedPostgres | undefined;

export async function setup() {
  fs.rmSync(DIR, { recursive: true, force: true });
  pg = new EmbeddedPostgres({ databaseDir: DIR, user: 'beronee', password: 'test_pw', port: PORT, persistent: false });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('beronee_test');
  const url = `postgresql://beronee:test_pw@localhost:${PORT}/beronee_test`;
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts', { env: { ...process.env, DATABASE_URL: url, SEED_DEV_DATA: 'true', NODE_ENV: 'test' }, stdio: 'pipe' });
}

export async function teardown() {
  await pg?.stop();
  fs.rmSync(DIR, { recursive: true, force: true });
}
