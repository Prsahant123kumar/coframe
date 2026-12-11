import http from 'http';
import mongoose from 'mongoose';
import { app } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';

async function main() {
  await connectDb();

  // We use a plain http.Server (not app.listen) because the WebSocket
  // collaboration server attaches to this same server in Milestone 4.
  const server = http.createServer(app);
  server.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down...');
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});