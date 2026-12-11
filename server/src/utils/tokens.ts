import jwt from 'jsonwebtoken';
import type { CookieOptions } from 'express';
import { env, isProd } from '../config/env';

export const REFRESH_COOKIE = 'refresh_token';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const signAccessToken = (userId: string) =>
  jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

export const signRefreshToken = (userId: string) =>
  jwt.sign({ sub: userId }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

function subjectOf(payload: string | jwt.JwtPayload): string {
  if (typeof payload === 'string' || typeof payload.sub !== 'string') {
    throw new Error('Invalid token payload');
  }
  return payload.sub;
}

export const verifyAccessToken = (token: string) =>
  subjectOf(jwt.verify(token, env.JWT_ACCESS_SECRET));

export const verifyRefreshToken = (token: string) =>
  subjectOf(jwt.verify(token, env.JWT_REFRESH_SECRET));

// In production the client and API usually live on different domains
// (e.g. Vercel + Render), so the cookie must be SameSite=None; Secure.
export const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: REFRESH_MAX_AGE_MS,
};