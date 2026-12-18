import {
  fromSupabaseUrl,
  type AuthResult,
  type SupabaseEnv,
} from '@supabase/server';
import {
  createAdminClient,
  createContextClient,
  resolveEnv,
  verifyAuth,
} from '@supabase/server/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Request as ExpressRequest } from 'express';
import type { ApiEnv } from '../config/env.js';

export interface SupabaseStatusSummary {
  configured: boolean;
  host: string | null;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  hasJwksUrl: boolean;
  reachable: boolean;
  errorCode?: string;
}

function buildSupabaseEnvOverrides(env: ApiEnv): Partial<SupabaseEnv> {
  const publishableKeys: Record<string, string> = env.SUPABASE_PUBLISHABLE_KEY
    ? { default: env.SUPABASE_PUBLISHABLE_KEY }
    : {};
  const secretKeys: Record<string, string> = env.SUPABASE_SECRET_KEY
    ? { default: env.SUPABASE_SECRET_KEY }
    : {};

  return {
    url: env.SUPABASE_URL ?? '',
    publishableKeys,
    secretKeys,
    jwks: env.SUPABASE_JWKS_URL ? new URL(env.SUPABASE_JWKS_URL) : null,
  };
}

export function resolveSupabaseServerEnv(env: ApiEnv) {
  return resolveEnv(buildSupabaseEnvOverrides(env));
}

export function isSupabaseServerConfigured(env: ApiEnv): boolean {
  const resolved = resolveSupabaseServerEnv(env);
  if (resolved.error) {
    return false;
  }
  return Boolean(
    resolved.data.url &&
      (Object.keys(resolved.data.publishableKeys).length > 0 ||
        Object.keys(resolved.data.secretKeys).length > 0),
  );
}

export function getSupabaseAdminClient(env: ApiEnv): SupabaseClient | null {
  const resolved = resolveSupabaseServerEnv(env);
  if (resolved.error || Object.keys(resolved.data.secretKeys).length === 0) {
    return null;
  }
  return createAdminClient({
    env: buildSupabaseEnvOverrides(env),
  });
}

export function getSupabaseAnonClient(
  env: ApiEnv,
  bearerToken?: string,
): SupabaseClient | null {
  const resolved = resolveSupabaseServerEnv(env);
  if (resolved.error || Object.keys(resolved.data.publishableKeys).length === 0) {
    return null;
  }
  return createContextClient({
    env: buildSupabaseEnvOverrides(env),
    ...(bearerToken ? { auth: { token: bearerToken } } : {}),
  });
}

function toWebRequest(req: ExpressRequest): Request {
  const headers = new Headers();
  const authHeader = req.get('authorization');
  const apiKeyHeader = req.get('apikey');
  if (authHeader) {
    headers.set('authorization', authHeader);
  }
  if (apiKeyHeader) {
    headers.set('apikey', apiKeyHeader);
  }
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost';
  return new Request(`${protocol}://${host}${req.originalUrl}`, {
    method: req.method,
    headers,
  });
}

export async function verifySupabaseRequestAuth(
  req: ExpressRequest,
  env: ApiEnv,
): Promise<
  | { ok: true; auth: AuthResult }
  | { ok: false; status: number; code: string; message: string }
> {
  const resolved = resolveSupabaseServerEnv(env);
  if (resolved.error) {
    return {
      ok: false,
      status: 500,
      code: resolved.error.code,
      message: 'Supabase server configuration is incomplete.',
    };
  }

  const webReq = toWebRequest(req);
  const { data, error } = await verifyAuth(webReq, {
    auth: 'user',
    audience: 'authenticated',
    issuer: fromSupabaseUrl(resolved.data.url),
    env: buildSupabaseEnvOverrides(env),
  });

  if (error) {
    return {
      ok: false,
      status: error.status,
      code: error.code,
      message: error.message,
    };
  }

  return { ok: true, auth: data };
}

export async function checkSupabaseServerStatus(
  env: ApiEnv,
): Promise<SupabaseStatusSummary> {
  const resolved = resolveSupabaseServerEnv(env);
  if (resolved.error) {
    return {
      configured: false,
      host: env.SUPABASE_URL ? new URL(env.SUPABASE_URL).host : null,
      hasPublishableKey: Boolean(
        env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEYS,
      ),
      hasSecretKey: Boolean(env.SUPABASE_SECRET_KEY || env.SUPABASE_SECRET_KEYS),
      hasJwksUrl: Boolean(env.SUPABASE_JWKS_URL || env.SUPABASE_JWKS),
      reachable: false,
      errorCode: resolved.error.code,
    };
  }

  const host = new URL(resolved.data.url).host;
  const hasPublishableKey = Object.keys(resolved.data.publishableKeys).length > 0;
  const hasSecretKey = Object.keys(resolved.data.secretKeys).length > 0;
  const hasJwksUrl = Boolean(resolved.data.jwks);

  const admin = hasSecretKey ? getSupabaseAdminClient(env) : null;
  if (!admin) {
    return {
      configured: hasPublishableKey,
      host,
      hasPublishableKey,
      hasSecretKey,
      hasJwksUrl,
      reachable: false,
    };
  }

  try {
    const { error } = await admin.storage.listBuckets();
    return {
      configured: true,
      host,
      hasPublishableKey,
      hasSecretKey,
      hasJwksUrl,
      reachable: !error,
      ...(error ? { errorCode: error.message } : {}),
    };
  } catch {
    return {
      configured: true,
      host,
      hasPublishableKey,
      hasSecretKey,
      hasJwksUrl,
      reachable: false,
      errorCode: 'SUPABASE_UNREACHABLE',
    };
  }
}
