#!/usr/bin/env node
/**
 * A Supabase-shaped gateway in front of the local PostgREST.
 *
 * supabase-js talks to /rest/v1 for data and /auth/v1 for sessions. This maps
 * those onto plain PostgREST plus a minimal email/password endpoint backed by
 * the same auth.users table Supabase uses (bcrypt via pgcrypto). The result is
 * an endpoint the unmodified app can point at, so nothing in the application
 * code has to know whether it is running against hosted Supabase or not.
 *
 * Development only. Real deployments use Supabase, which provides all of this.
 */
import http from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.GATEWAY_PORT ?? 54321);
const PGRST = process.env.PGRST_URL ?? 'http://127.0.0.1:54322';
const SECRET = process.env.JWT_SECRET ?? 'super-secret-jwt-token-with-at-least-32-characters-long';
const PGHOST = process.env.PGHOST ?? `${process.cwd()}/.local-stack/socket`;
const PGPORT = process.env.PGPORT ?? '5433';
const PGDATABASE = process.env.PGDATABASE ?? 'gbp';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function sign(payload) {
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64(payload);
  const sig = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verify(token) {
  const [h, b, s] = (token ?? '').split('.');
  if (!h || !b || !s) return null;
  const expected = createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url');
  const a = Buffer.from(s);
  const e = Buffer.from(expected);
  if (a.length !== e.length || !timingSafeEqual(a, e)) return null;
  try {
    const claims = JSON.parse(Buffer.from(b, 'base64url').toString('utf8'));
    if (claims.exp && claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

async function sql(text) {
  const { stdout } = await execFileAsync('psql', [
    '-h', PGHOST, '-p', PGPORT, '-U', 'postgres', '-d', PGDATABASE, '-At', '-c', text,
  ]);
  return stdout.trim();
}

/** First column of the first row, with psql's command tag stripped if present. */
function firstValue(out) {
  return out.split('\n')[0]?.trim() ?? '';
}

const quote = (s) => `'${String(s).replace(/'/g, "''")}'`;

function sessionFor(user) {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = 60 * 60;
  const access_token = sign({
    iss: 'supabase-local', sub: user.id, email: user.email, aud: 'authenticated',
    role: 'authenticated', iat: now, exp: now + expiresIn,
  });
  return {
    access_token,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: now + expiresIn,
    refresh_token: sign({ sub: user.id, email: user.email, typ: 'refresh', iat: now, exp: now + 60 * 60 * 24 * 30 }),
    user: {
      id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email,
      email_confirmed_at: new Date().toISOString(), phone: '',
      confirmed_at: new Date().toISOString(), last_sign_in_at: new Date().toISOString(),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {}, identities: [], is_anonymous: false,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    },
  };
}

/**
 * Echo whatever headers the browser said it wants to send.
 *
 * A fixed allow-list rots: supabase-js adds a header (x-supabase-api-version
 * was the last one) and every browser request starts failing preflight, while
 * server-side calls carry on working — so it looks like the app is broken only
 * on the phone. Echoing the request's own list cannot fall behind. This is a
 * local development gateway; a real deployment should name its headers.
 */
function allowedHeaders(req) {
  const asked = req.headers['access-control-request-headers'];
  if (typeof asked === 'string' && asked.trim()) return asked;
  return 'authorization, apikey, content-type, prefer, x-client-info, x-supabase-api-version, accept-profile, content-profile, range';
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  });
  res.end(payload);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);

  // A 204 must not carry a body, and browsers reject the preflight if it does.
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': req.headers.origin ?? '*',
      'Access-Control-Allow-Headers': allowedHeaders(req),
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }

  // ------------------------------------------------------------------ auth
  if (url.pathname.startsWith('/auth/v1/')) {
    const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');

    if (url.pathname === '/auth/v1/token') {
      const grant = url.searchParams.get('grant_type');
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');

      if (grant === 'password') {
        const row = await sql(
          `select id || '|' || email from auth.users
            where email = ${quote(body.email)}
              and encrypted_password = extensions.crypt(${quote(body.password)}, encrypted_password)`,
        );
        if (!row) return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
        const [id, email] = row.split('|');
        return json(res, 200, sessionFor({ id, email }));
      }

      if (grant === 'refresh_token') {
        const claims = verify(body.refresh_token);
        if (!claims) return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid refresh token' });
        return json(res, 200, sessionFor({ id: claims.sub, email: claims.email }));
      }
      return json(res, 400, { error: 'unsupported_grant_type' });
    }

    if (url.pathname === '/auth/v1/signup') {
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      if (!email.includes('@')) return json(res, 400, { error: 'validation_failed', msg: 'A valid email is required' });
      if (password.length < 6) return json(res, 422, { error: 'weak_password', msg: 'Password is too short' });

      const existing = await sql(`select id from auth.users where email = ${quote(email)}`);
      if (existing) {
        return json(res, 422, { error: 'user_already_exists', msg: 'A user with this email already exists' });
      }

      const meta = JSON.stringify(body.data ?? {});
      // Wrapped in a CTE so the statement is a SELECT: a bare INSERT ... RETURNING
      // makes psql print its "INSERT 0 1" status line after the value, which
      // would end up inside the JWT subject.
      const id = await sql(
        `with created as (
           insert into auth.users (email, encrypted_password, raw_user_meta_data)
           values (${quote(email)}, extensions.crypt(${quote(password)}, extensions.gen_salt('bf')), ${quote(meta)}::jsonb)
           returning id
         ) select id from created`,
      );
      // The on_auth_user_created trigger has already made the public profile.
      return json(res, 200, sessionFor({ id, email }));
    }

    if (url.pathname === '/auth/v1/user') {
      const claims = verify(bearer);
      if (!claims) return json(res, 401, { message: 'invalid claim: missing sub claim' });
      return json(res, 200, sessionFor({ id: claims.sub, email: claims.email }).user);
    }

    if (url.pathname === '/auth/v1/logout') return json(res, 204, {});

    return json(res, 404, { message: `not implemented in the local gateway: ${url.pathname}` });
  }

  // ------------------------------------------------------------------ rest
  if (url.pathname.startsWith('/rest/v1')) {
    const target = PGRST + url.pathname.replace(/^\/rest\/v1/, '') + url.search;
    const headers = { ...req.headers };
    delete headers.host;
    delete headers.connection;
    delete headers['content-length'];
    // PostgREST authenticates with the bearer token; apikey is Supabase-only.
    delete headers.apikey;

    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
    const upstream = await fetch(target, { method: req.method, headers, body });
    const text = await upstream.text();
    const out = {};
    for (const [k, v] of upstream.headers) {
      // PostgREST sets its own CORS headers. Passing them through as well leaves
      // two Access-Control-Allow-Origin headers on the response, which browsers
      // reject outright -- so ours are the only ones.
      if (k.startsWith('access-control-')) continue;
      if (['content-encoding', 'transfer-encoding', 'connection'].includes(k)) continue;
      out[k] = v;
    }
    out['access-control-allow-origin'] = req.headers.origin ?? '*';
    out['access-control-expose-headers'] = 'content-range, content-location';
    out['content-length'] = String(Buffer.byteLength(text));
    res.writeHead(upstream.status, out);
    return res.end(text);
  }

  return json(res, 404, { message: 'not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`local Supabase gateway on http://127.0.0.1:${PORT}  ->  PostgREST ${PGRST}`);
});
