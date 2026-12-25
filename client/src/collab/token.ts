// Reads when a login token runs out, WITHOUT checking its signature (the server
// does that). We only need to know "is it about to expire?", so we can get a
// new one before reconnecting.
export function tokenExpiresWithin(token: string | null, ms: number, now = Date.now()): boolean {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 - now < ms;
  } catch {
    return true; // unreadable: treat as expired
  }
}