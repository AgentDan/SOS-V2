export function parseCookies(header) {
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    if (!key) continue;
    const raw = part.slice(index + 1).trim();
    try {
      cookies[key] = decodeURIComponent(raw);
    } catch {
      cookies[key] = raw;
    }
  }
  return cookies;
}

export function readCookie(req, name) {
  const cookies = parseCookies(req.headers?.cookie);
  return cookies[name] || '';
}

export function isSecureRequest(req) {
  if (req.secure) return true;
  if (req.protocol === 'https') return true;
  const forwarded = String(req.headers?.['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return forwarded === 'https';
}

export function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge != null) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  if (options.path) parts.push(`Path=${options.path}`);
  return parts.join('; ');
}

export function sessionCookieOptions(req, maxAgeSeconds) {
  return {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: isSecureRequest(req),
    maxAge: maxAgeSeconds,
  };
}

export function setSessionCookie(res, req, name, token, maxAgeSeconds) {
  res.setHeader('Set-Cookie', serializeCookie(name, token, sessionCookieOptions(req, maxAgeSeconds)));
}

export function clearSessionCookie(res, req, name) {
  res.setHeader(
    'Set-Cookie',
    serializeCookie(name, '', {
      ...sessionCookieOptions(req, 0),
      maxAge: 0,
    }),
  );
}
