import { describe, expect, it } from 'vitest';
import { DEFAULT_FRONTEND_ORIGINS, parseEnv } from '../src/config/env.js';

describe('environment validation', () => {
  it('applies safe defaults in development', () => {
    const env = parseEnv({});

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.FRONTEND_ORIGIN).toBe(DEFAULT_FRONTEND_ORIGINS.join(','));
    expect(env.SESSION_SECRET).toBeUndefined();
  });

  it('parses valid explicit values', () => {
    const env = parseEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      FRONTEND_ORIGIN: 'https://cafe.example.com',
      SESSION_SECRET: 'a-very-long-random-secret-key-at-least-32-chars',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/postgres',
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(8080);
    expect(env.FRONTEND_ORIGIN).toBe('https://cafe.example.com');
    expect(env.DATABASE_URL).toBe(
      'postgresql://user:pass@localhost:5432/postgres',
    );
  });

  it('rejects invalid port numbers', () => {
    expect(() => parseEnv({ PORT: '70000' })).toThrow(
      /Invalid environment configuration/,
    );
  });

  it('rejects invalid FRONTEND_ORIGIN URLs', () => {
    expect(() => parseEnv({ FRONTEND_ORIGIN: 'not-a-url' })).toThrow(
      /Invalid environment configuration/,
    );
  });

  it('requires SESSION_SECRET in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(
      /SESSION_SECRET is required in production/,
    );
  });

  it('rejects short SESSION_SECRET when provided', () => {
    expect(() => parseEnv({ SESSION_SECRET: 'too-short' })).toThrow(
      /at least 32 characters/,
    );
  });
});
