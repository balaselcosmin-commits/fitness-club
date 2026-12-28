// Punctul de pornire: verifică .env, se conectează la MongoDB, apoi ascultă pe port.
import app from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { assertServerEnv, env } from './config/env.js';
import { startReminders } from './services/reminder.service.js';

async function start() {
  assertServerEnv();

  console.log('Conectare la MongoDB...');
  await connectDb(env.mongoUri);
  console.log('MongoDB conectat.');

  const server = app.listen(env.port, (error) => {
    if (error) {
      console.error(`Serverul nu a putut porni pe portul ${env.port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`API pornit: http://localhost:${env.port}/api/health`);
    startReminders();
  });

  // Închidere curată la Ctrl+C sau când platforma de găzduire oprește serverul.
  const shutdown = () => {
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error(`Pornire eșuată: ${error.message}`);
  process.exit(1);
});
