import { ApiErrorResponseSchema, HealthResponseSchema } from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';

describe('GET /api/v1/health', () => {
  const env = parseEnv({ NODE_ENV: 'test' });
  const app = createApp(env);

  it('returns 200 and matches HealthResponseSchema', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    const parsed = HealthResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.data.status).toBe('ok');
      expect(parsed.data.data.service).toBe('cafe-api');
      expect(parsed.data.data.environment).toBe('test');
    }
  });

  it('returns 404 JSON envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    const parsed = ApiErrorResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.error.code).toBe('NOT_FOUND');
    }
  });
});
