import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const SCRYPT_PARAMS = {
  N: 16384,
  r: 8,
  p: 1,
  keylen: 64,
};

const SALT_BYTES = 16;

function encodeParams(params) {
  return `N=${params.N},r=${params.r},p=${params.p},keylen=${params.keylen}`;
}

function parseParams(raw) {
  const params = { ...SCRYPT_PARAMS };
  for (const part of String(raw).split(',')) {
    const [key, value] = part.split('=');
    const number = Number(value);
    if (!key || !Number.isInteger(number) || number <= 0) return null;
    if (key === 'N' || key === 'r' || key === 'p' || key === 'keylen') {
      params[key] = number;
    }
  }
  return params;
}

function safeEqual(left, right) {
  const a = Buffer.isBuffer(left) ? left : Buffer.from(left);
  const b = Buffer.isBuffer(right) ? right : Buffer.from(right);
  if (a.length !== b.length) {
    const dummy = Buffer.alloc(a.length);
    timingSafeEqual(a, dummy);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(String(password), salt, SCRYPT_PARAMS.keylen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
  });
  return `scrypt$${encodeParams(SCRYPT_PARAMS)}$${salt.toString('hex')}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'scrypt') return false;

  const params = parseParams(parts[1]);
  if (!params) return false;

  let salt;
  let expected;
  try {
    salt = Buffer.from(parts[2], 'hex');
    expected = Buffer.from(parts[3], 'hex');
  } catch {
    return false;
  }
  if (!salt.length || !expected.length) return false;

  const derived = await scrypt(String(password), salt, params.keylen, {
    N: params.N,
    r: params.r,
    p: params.p,
  });
  return safeEqual(Buffer.from(derived), expected);
}

export async function verifyPasswordAgainstDummy(password) {
  const dummy = await hashPassword('dummy-password-value');
  await verifyPassword(password, dummy);
  return false;
}
