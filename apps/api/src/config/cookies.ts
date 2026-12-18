import type { CookieOptions } from 'express';
import type { ApiEnv } from './env.js';

export const ADMIN_SESSION_COOKIE_NAME = 'cafe_admin_session';
export const CSRF_COOKIE_NAME = 'cafe_csrf';

function isSecureCookie(env: ApiEnv): boolean {
  return env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none';
}

export function getSessionCookieOptions(env: ApiEnv): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.COOKIE_SAME_SITE,
    secure: isSecureCookie(env),
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  };
}

export function getCsrfCookieOptions(env: ApiEnv): CookieOptions {
  return {
    httpOnly: false,
    sameSite: env.COOKIE_SAME_SITE,
    secure: isSecureCookie(env),
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  };
}

export function getClearSessionCookieOptions(env: ApiEnv): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.COOKIE_SAME_SITE,
    secure: isSecureCookie(env),
    path: '/',
  };
}

export function getClearCsrfCookieOptions(env: ApiEnv): CookieOptions {
  return {
    httpOnly: false,
    sameSite: env.COOKIE_SAME_SITE,
    secure: isSecureCookie(env),
    path: '/',
  };
}
