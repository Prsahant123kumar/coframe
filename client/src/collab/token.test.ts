import { describe, expect, it } from 'vitest';
import { tokenExpiresWithin } from './token';

// Builds a token shaped like ours. The signature is fake, which is fine:
// this function only reads the expiry time.
const b64url = (obj: unknown) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenExpiringAt = (exp: number) => `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'u1', exp })}.signature`;

const NOW = 1_700_000_000_000;
const inSeconds = (s: number) => Math.floor(NOW / 1000) + s;

describe('tokenExpiresWithin', () => {
  it('false for a token with plenty of time left', () => {
    expect(tokenExpiresWithin(tokenExpiringAt(inSeconds(600)), 60_000, NOW)).toBe(false);
  });
  it('true when it runs out inside the window', () => {
    expect(tokenExpiresWithin(tokenExpiringAt(inSeconds(30)), 60_000, NOW)).toBe(true);
  });
  it('true when already expired', () => {
    expect(tokenExpiresWithin(tokenExpiringAt(inSeconds(-5)), 60_000, NOW)).toBe(true);
  });
  it('true for no token, garbage, or a token without an expiry', () => {
    expect(tokenExpiresWithin(null, 60_000, NOW)).toBe(true);
    expect(tokenExpiresWithin('garbage', 60_000, NOW)).toBe(true);
    expect(tokenExpiresWithin(`${b64url({})}.${b64url({ sub: 'u1' })}.x`, 60_000, NOW)).toBe(true);
  });
});