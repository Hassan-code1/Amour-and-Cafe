import argon2 from 'argon2';

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(
  passwordHash: string,
  plainPassword: string,
): Promise<boolean> {
  if (!passwordHash || !plainPassword) {
    return false;
  }

  try {
    return await argon2.verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}
