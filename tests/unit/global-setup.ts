/** Starts a throwaway MongoDB for the whole run, so `npm test` needs nothing else. TEST_MONGODB_URI points at another server instead. */
import { MongoMemoryServer } from 'mongodb-memory-server';
export default async function setup() {
  if (process.env.TEST_MONGODB_URI) return;
  const db = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  process.env.TEST_MONGODB_URI = db.getUri().replace(/\/$/, '');
  return async () => { await db.stop(); };
}
