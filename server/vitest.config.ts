import { defineConfig } from 'vitest/config';

// Tests run with their own settings, never with the real .env.
export default defineConfig({
  test: {
    environment: 'node',
    env: {
      JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret',
      CLIENT_URL: 'http://localhost:5173',
    },
  },
});