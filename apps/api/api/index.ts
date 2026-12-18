import { createApp } from '../src/app.js';
import { getEnv, loadDotEnvFiles } from '../src/config/env.js';

loadDotEnvFiles();

const env = getEnv();
const app = createApp(env);

export default app;
