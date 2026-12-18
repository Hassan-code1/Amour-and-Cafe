import { createApp } from './app.js';
import { getEnv, loadDotEnvFiles } from './config/env.js';

loadDotEnvFiles();

const env = getEnv();
const devClockIso =
  env.NODE_ENV === 'development' ? env.DEV_CLOCK_ISO : undefined;
const app = createApp(
  env,
  devClockIso ? { now: () => new Date(devClockIso) } : {},
);

const server = app.listen(env.PORT, () => {
  console.log(`cafe-api listening on http://localhost:${String(env.PORT)} (${env.NODE_ENV})`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}; shutting down cafe-api...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
