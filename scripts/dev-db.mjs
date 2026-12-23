// Local MongoDB for development, no system install needed. Data lives in .data/ and survives restarts.
import { MongoMemoryServer } from 'mongodb-memory-server';
import { mkdirSync } from 'node:fs';
mkdirSync('.data/db', { recursive: true });
const server = await MongoMemoryServer.create({
  instance: { port: 27028, dbPath: '.data/db', storageEngine: 'wiredTiger', ip: '127.0.0.1' },
});
console.log(`MongoDB ready: ${server.getUri()}`);
const stop = async () => { await server.stop({ doCleanup: false }); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
