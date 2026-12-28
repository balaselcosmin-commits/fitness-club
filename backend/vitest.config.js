import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    env: {
      JWT_SECRET: 'secret-folosit-doar-in-testele-automate',
      RESEND_API_KEY: '',
      STRIPE_SECRET_KEY: '', // testele nu folosesc niciodată cheile din .env
      STRIPE_WEBHOOK_SECRET: 'whsec_folosit_doar_in_teste',
    },
    globalSetup: ['tests/helpers/globalSetup.js'],
  },
});
