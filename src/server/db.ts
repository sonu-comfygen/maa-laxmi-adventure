import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { env, setStoredSecret } from './env';
import { firstFill } from './first-fill';

const g = globalThis as unknown as { __mongo?: Promise<typeof mongoose> };

/** One random secret per database, so MONGODB_URI is the only setting the full site needs. The first instance to arrive creates it; the rest read it. */
async function loadSecret(m: typeof mongoose): Promise<void> {
  const secrets = m.connection.collection<{ _id: string; value: string }>('secrets');
  const put = () => secrets.findOneAndUpdate({ _id: 'session' }, { $setOnInsert: { value: randomBytes(32).toString('hex') } }, { upsert: true, returnDocument: 'after' });
  const row = await put().catch((e: { code?: number }) => { if (e.code === 11000) return put(); throw e; });
  if (!row) throw new Error('The session secret could not be created');
  setStoredSecret(row.value);
}

/** Idempotent. Call at the top of every service function that touches the database. */
export function connect(): Promise<typeof mongoose> {
  if (!g.__mongo) {
    if (!env.mongoUri) throw new Error('MONGODB_URI is not set');
    mongoose.set('strictQuery', true);
    g.__mongo = mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000, ...(process.env.VERCEL ? { maxPoolSize: 5 } : {}) }).then(async (m) => {
      if (!process.env.SESSION_SECRET) await loadSecret(m);
      await firstFill(m);
      return m;
    }).catch((e) => {
      g.__mongo = undefined;
      throw e;
    });
  }
  return g.__mongo;
}
