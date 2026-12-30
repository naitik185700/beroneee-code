/**
 * Starts a local embedded PostgreSQL for development/testing when no system Postgres exists.
 * Usage: npx tsx scripts/dev-db.ts [port] [dataDir] [dbName]
 */
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';

const port = Number(process.argv[2] ?? 54329);
const dataDir = process.argv[3] ?? '.pgdata/dev';
const dbName = process.argv[4] ?? 'beronee';

async function main() {
  const fresh = !fs.existsSync(dataDir);
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'beronee',
    password: 'beronee_dev_only',
    port,
    persistent: true,
  });
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase(dbName);
  console.log(`READY postgresql://beronee:beronee_dev_only@localhost:${port}/${dbName}`);
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  setInterval(() => {}, 1 << 30);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
