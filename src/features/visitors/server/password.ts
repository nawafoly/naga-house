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

/**
 * Cloudflare production Workers limit each native PBKDF2 call to 100,000
 * iterations. This is a versioned six-stage chained PBKDF2-SHA256 KDF:
 * six sequential 100,000-iteration derivations, NOT a single standard
 * 600,000-iteration PBKDF2 operation. Never change the chain or salt
 * format without a password-hash format migration.
 *
 * The existing schema's password_iterations=600000 denotes total work.
 * Email identities are empty on staging when this scheme is introduced.
 */
const PBKDF2_ROUNDS = 6;
const PBKDF2_PER_ROUND = ITERATIONS / PBKDF2_ROUNDS;
const KDF_DOMAIN = new TextEncoder().encode("NAGA-HOUSE-PBKDF2-CHAIN-v1");

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  if (iterations !== ITERATIONS) throw new Error("UNSUPPORTED_PASSWORD_HASH");
  let material: Uint8Array<ArrayBuffer> = new TextEncoder().encode(password);
  for (let round = 0; round < PBKDF2_ROUNDS; round++) {
    const key = await crypto.subtle.importKey(
      "raw", material, "PBKDF2", false, ["deriveBits"]
    );
    // Domain separation avoids reusing the same salt across chain stages.
    const roundSalt = new Uint8Array(salt.length + KDF_DOMAIN.length + 1);
    roundSalt.set(salt, 0);
    roundSalt.set(KDF_DOMAIN, salt.length);
    roundSalt[roundSalt.length - 1] = round;
    material = new Uint8Array(await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: roundSalt, iterations: PBKDF2_PER_ROUND, hash: "SHA-256" },
      key,
      HASH_BYTES * 8
    ));
  }
  return material;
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
