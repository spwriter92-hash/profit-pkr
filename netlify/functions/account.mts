import { createHash, randomBytes } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import { compare, hash } from 'bcryptjs';
import { and, eq, gt, lt, lte, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { authAttempts, sessions, users } from '../../db/schema.js';

const cookieName = '__Host-profitpkr.sid';
const sessionSeconds = 7 * 24 * 60 * 60;
const attemptSeconds = 15 * 60;
const publicUser = { id: users.id, name: users.name, phone: users.phone };

export const config: Config = {
  path: ['/api/me', '/api/auth/signup', '/api/auth/login', '/api/auth/logout'],
};

function json(body: object, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

function cookie(token: string, maxAge: number) {
  return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function currentSession(request: Request) {
  const entry = request.headers.get('cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  const token = entry?.slice(cookieName.length + 1);
  return token && /^[\w-]{43}$/.test(token) ? digest(token) : null;
}

function newSession(userId: number) {
  const token = randomBytes(32).toString('base64url');
  return {
    record: { tokenHash: digest(token), userId, expiresAt: new Date(Date.now() + sessionSeconds * 1000) },
    header: { 'Set-Cookie': cookie(token, sessionSeconds) },
  };
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizePhone(value: string) {
  const number = value.replace(/[\s()-]/g, '');
  if (!/^\+?[0-9]{10,15}$/.test(number)) return null;
  const localMobile = /^(?:0|\+?92|0092)(3[0-9]{9})$/.exec(number);
  return localMobile ? `+92${localMobile[1]}` : number;
}

async function allowAttempt(ip: string) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + attemptSeconds * 1000);
  await db.delete(authAttempts).where(lte(authAttempts.expiresAt, now));
  const [attempt] = await db.insert(authAttempts)
    .values({ source: digest(ip), count: 1, expiresAt })
    .onConflictDoUpdate({
      target: authAttempts.source,
      set: { count: sql`${authAttempts.count} + 1` },
      setWhere: lt(authAttempts.count, 10),
    })
    .returning({ count: authAttempts.count });
  return Boolean(attempt);
}

async function signup(input: Record<string, unknown>, previousSession: string | null) {
  const name = text(input.name);
  const email = text(input.email).toLowerCase() || null;
  const phone = normalizePhone(text(input.phone));
  const password = typeof input.password === 'string' ? input.password : '';

  if (name.length < 2 || name.length > 80) return json({ error: 'Enter a name between 2 and 80 characters.' }, 400);
  if (!phone) return json({ error: 'Enter a valid mobile number.' }, 400);
  if (email && (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return json({ error: 'Enter a valid email address or leave it blank.' }, 400);
  }
  if (password.length < 10 || Buffer.byteLength(password) > 72) {
    return json({ error: 'Use at least 10 characters and no more than 72 bytes for your password.' }, 400);
  }

  const passwordHash = await hash(password, 12);
  const account = await db.transaction(async (transaction) => {
    const [user] = await transaction.insert(users)
      .values({ name, phone, email, passwordHash })
      .onConflictDoNothing()
      .returning(publicUser);
    if (!user) return null;

    const session = newSession(user.id);
    await transaction.insert(sessions).values(session.record);
    if (previousSession) await transaction.delete(sessions).where(eq(sessions.tokenHash, previousSession));
    return { user, header: session.header };
  });

  if (!account) return json({ error: 'This mobile number or email is already registered. Log in instead.' }, 409);
  return json({ message: 'Account created. You’re signed in.', user: account.user }, 201, account.header);
}

async function login(input: Record<string, unknown>, previousSession: string | null) {
  const identity = text(input.identity).toLowerCase();
  const password = typeof input.password === 'string' ? input.password : '';
  if (!identity || !password) return json({ error: 'Enter your mobile number or email and password.' }, 400);
  if (identity.length > 160 || Buffer.byteLength(password) > 72) return json({ error: 'Incorrect login details.' }, 401);

  const phone = normalizePhone(identity);
  const [user] = await db.select({ ...publicUser, passwordHash: users.passwordHash }).from(users)
    .where(phone ? eq(users.phone, phone) : eq(users.email, identity)).limit(1);
  if (!user) {
    await hash(password, 12);
    return json({ error: 'Incorrect login details.' }, 401);
  }
  if (!(await compare(password, user.passwordHash))) return json({ error: 'Incorrect login details.' }, 401);

  const session = newSession(user.id);
  await db.delete(sessions).where(lte(sessions.expiresAt, new Date()));
  if (previousSession) await db.delete(sessions).where(eq(sessions.tokenHash, previousSession));
  await db.insert(sessions).values(session.record);
  return json({ message: 'You’re signed in.', user: { id: user.id, name: user.name, phone: user.phone } }, 200, session.header);
}

export default async function account(request: Request, context: Context) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = path === '/api/me' ? 'GET' : 'POST';
  if (request.method !== method) return json({ error: 'Method not allowed.' }, 405, { Allow: method });
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return json({ error: 'Request origin rejected.' }, 403);

  const sessionHash = currentSession(request);
  try {
    if (path === '/api/me') {
      if (!sessionHash) return json({ user: null });
      const [user] = await db.select(publicUser).from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.tokenHash, sessionHash), gt(sessions.expiresAt, new Date()))).limit(1);
      return json({ user: user ?? null });
    }
    if (path === '/api/auth/logout') {
      if (sessionHash) await db.delete(sessions).where(eq(sessions.tokenHash, sessionHash));
      return json({ message: 'You’re logged out.', user: null }, 200, { 'Set-Cookie': cookie('', 0) });
    }
    if (path !== '/api/auth/signup' && path !== '/api/auth/login') return json({ error: 'Not found.' }, 404);

    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Expected JSON account details.' }, 415);
    }
    const body = await request.text();
    if (Buffer.byteLength(body) > 12 * 1024) return json({ error: 'Account details are too long.' }, 413);
    let input: unknown;
    try {
      input = JSON.parse(body);
    } catch {
      return json({ error: 'Invalid account details.' }, 400);
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Invalid account details.' }, 400);
    if (!(await allowAttempt(context.ip || 'unknown'))) {
      return json({ error: 'Too many attempts. Wait 15 minutes and try again.' }, 429, { 'Retry-After': String(attemptSeconds) });
    }
    return path === '/api/auth/signup'
      ? await signup(input as Record<string, unknown>, sessionHash)
      : await login(input as Record<string, unknown>, sessionHash);
  } catch {
    console.error('Account data request failed.');
    return json({ error: 'The account service is temporarily unavailable. Please try again.' }, 500);
  }
}
