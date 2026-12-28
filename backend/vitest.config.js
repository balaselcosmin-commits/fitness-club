import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    env: { JWT_SECRET: 'secret-folosit-doar-in-testele-automate' },
    globalSetup: ['tests/helpers/globalSetup.js'],
  },
});
