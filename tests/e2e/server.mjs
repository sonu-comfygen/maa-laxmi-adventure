/** Production build + in-memory MongoDB + seed + one admin. Nothing here touches .env or the development database. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { MongoMemoryServer } from 'mongodb-memory-server';
const db = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
const env = { ...process.env, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '4410', SITE_URL: 'http://localhost:4410', MONGODB_URI: db.getUri('e2e'), SESSION_SECRET: 'e2e-secret-e2e-secret-e2e-secret-1234', SMTP_HOST: '', UPLOAD_DIR: '.data/e2e-uploads', ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'e2e-only-password-1', ADMIN_NAME: 'E2E Admin' };
for (const s of ['scripts/seed.ts', 'scripts/create-admin.ts']) {
  // Not spawnSync: that would stop this process reading the database's output, and the database would hang.
  const [code] = await once(spawn('npx', ['tsx', s], { env, stdio: 'inherit' }), 'exit');
  if (code) { await db.stop(); process.exit(1); }
}
const app = spawn('node', ['dist/server/entry.mjs'], { env, stdio: 'inherit' });
const stop = async () => { app.kill(); await db.stop(); process.exit(0); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
app.on('exit', stop);
