const SENSITIVE_KEY_PATTERN =
  /(password|passcode|token|secret|cookie|authorization|phone|session|csrf|credential)/i;

export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 5) {
    return '[TRUNCATED]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeLogValue(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function sanitizeAuditMetadata(
  metadata: Record<string, unknown>,
): Record<string, unknown> {
  const sanitized = sanitizeLogValue(metadata);
  if (sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}

function writeLog(
  level: 'info' | 'warn' | 'error',
  message: string,
  meta?: Record<string, unknown>,
): void {
  const payload = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(meta ? { meta: sanitizeLogValue(meta) } : {}),
  };

  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    writeLog('info', message, meta);
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    writeLog('warn', message, meta);
  },
  error: (message: string, meta?: Record<string, unknown>) => {
    writeLog('error', message, meta);
  },
};
