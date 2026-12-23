import { randomUUID } from 'node:crypto';
import { connect } from './db';
import { ApiError } from './http';

/**
 * Runs fn while holding a named lease in MongoDB, so only one process at a time does it for that name.
 * The lease expires by itself if the holder dies; leaseMs must be longer than fn can take.
 */
export async function withLock<T>(name: string, fn: () => Promise<T>, { leaseMs = 15_000, waitMs = 3000 } = {}): Promise<T> {
  const db = (await connect()).connection.db!;
  const locks = db.collection<{ _id: string; owner: string; until: Date }>('locks');
  const owner = randomUUID();
  const giveUp = Date.now() + waitMs;
  for (;;) {
    const got = await locks.updateOne({ _id: name, until: { $lt: new Date() } }, { $set: { owner, until: new Date(Date.now() + leaseMs) } }, { upsert: true }).then(() => true, (e: { code?: number }) => { if (e.code === 11000) return false; throw e; });
    if (got) break;
    if (Date.now() > giveUp) throw new ApiError(409, 'Another change is being saved. Try again in a moment.', 'busy');
    await new Promise((r) => setTimeout(r, 50));
  }
  try { return await fn(); } finally { await locks.deleteOne({ _id: name, owner }); }
}
