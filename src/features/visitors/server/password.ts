const ITERATIONS = 600_000;
const HASH_BYTES = 32;
const SALT_BYTES = 16;

function encode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decode(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

export function validPassword(password: unknown): password is string {
  if (typeof password !== "string") return false;
  return password.length >= 12 &&
    password.length <= 128 &&
    new TextEncoder().encode(password).length <= 1024;
}

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new Uint8Array(salt), iterations, hash: "SHA-256" },
    key,
    HASH_BYTES * 8
  );

  return new Uint8Array(bits);
}

export async function hashPassword(password: string) {
  if (!validPassword(password)) {
    throw new Error("INVALID_PASSWORD");
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);

  return {
    password_hash: encode(hash),
    password_salt: encode(salt),
    password_iterations: ITERATIONS,
  };
}

export async function verifyPassword(
  password: string,
  record: {
    password_hash: string;
    password_salt: string;
    password_iterations: number;
  }
): Promise<boolean> {
  if (!validPassword(password)) return false;
  if (record.password_iterations !== ITERATIONS) return false;

  const salt = decode(record.password_salt);
  const expected = decode(record.password_hash);

  if (!salt || salt.length !== SALT_BYTES ||
      !expected || expected.length !== HASH_BYTES) return false;

  const actual = await derive(password, salt, record.password_iterations);

  let difference = 0;
  for (let i = 0; i < HASH_BYTES; i++) {
    difference |= actual[i] ^ expected[i];
  }

  return difference === 0;
}
