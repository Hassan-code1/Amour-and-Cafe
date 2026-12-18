import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function generateCsrfToken(): string {
  return randomBytes(32).toString('base64url');
}

export function generateTrackingToken(): string {
  return randomBytes(32).toString('base64url');
}

const RESERVATION_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateOrderNumber(cafeDateStr: string): string {
  const compactDate = cafeDateStr.replaceAll('-', '');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${compactDate}-${suffix}`;
}

export function generateReservationConfirmationCode(): string {
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const ch =
      RESERVATION_CODE_ALPHABET[
        (bytes[i] ?? 0) % RESERVATION_CODE_ALPHABET.length
      ] ?? '2';
    suffix += ch;
  }
  return `RES-${suffix}`;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function timingSafeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}
