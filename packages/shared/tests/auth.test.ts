import { describe, expect, it } from 'vitest';
import {
  AdminCreateUserRequestSchema,
  AdminLoginRequestSchema,
  AdminUserDtoSchema,
} from '../src/index.js';

describe('shared admin auth schemas', () => {
  it('normalizes login email and rejects empty password', () => {
    const parsed = AdminLoginRequestSchema.parse({
      email: '  OWNER@Example.Test ',
      password: 'some-password',
    });
    expect(parsed.email).toBe('owner@example.test');

    expect(
      AdminLoginRequestSchema.safeParse({
        email: 'owner@example.test',
        password: '',
      }).success,
    ).toBe(false);
  });

  it('enforces minimum password length when creating admin users', () => {
    expect(
      AdminCreateUserRequestSchema.safeParse({
        name: 'Staff Member',
        email: 'staff@example.test',
        password: 'short',
        role: 'STAFF',
      }).success,
    ).toBe(false);

    expect(
      AdminCreateUserRequestSchema.safeParse({
        name: 'Staff Member',
        email: 'staff@example.test',
        password: 'StrongPassword!2026',
        role: 'STAFF',
      }).success,
    ).toBe(true);
  });

  it('validates sanitized AdminUserDto without passwordHash', () => {
    const parsed = AdminUserDtoSchema.parse({
      id: '00000000-0000-4000-8000-000000000101',
      name: 'Owner',
      email: 'owner@example.test',
      role: 'OWNER',
      isActive: true,
      lastLoginAt: null,
      createdAt: '2026-12-14T15:30:00.000Z',
    });
    expect(parsed.role).toBe('OWNER');
  });
});
