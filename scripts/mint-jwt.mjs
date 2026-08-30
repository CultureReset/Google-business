#!/usr/bin/env node
// Mints an HS256 JWT with the same claim shape Supabase Auth issues, so the
// local PostgREST stack accepts it and auth.uid() resolves inside RLS.
//
//   node scripts/mint-jwt.mjs anon
//   node scripts/mint-jwt.mjs maya@northsidecoffee.test
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const SECRET = process.env.JWT_SECRET ?? 'super-secret-jwt-token-with-at-least-32-characters-long';
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

function sign(payload) {
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ iss: 'supabase-local', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365, ...payload });
  const sig = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

const arg = process.argv[2];
if (!arg || arg === 'anon') {
  console.log(sign({ role: 'anon' }));
  process.exit(0);
}

// Resolve the email to its user id straight out of the database.
const socket = process.env.PGHOST ?? `${process.cwd()}/.local-stack/socket`;
const port = process.env.PGPORT ?? '5433';
const db = process.env.DB ?? 'gbp';
const id = execFileSync('psql', [
  '-h', socket, '-p', port, '-U', 'postgres', '-d', db, '-At',
  '-c', `select id from auth.users where email = '${arg.replace(/'/g, "''")}'`,
], { encoding: 'utf8' }).trim();

if (!id) {
  console.error(`no user with email ${arg}`);
  process.exit(1);
}
console.log(sign({ role: 'authenticated', sub: id, email: arg, aud: 'authenticated' }));
