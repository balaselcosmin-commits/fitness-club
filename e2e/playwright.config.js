// Pornește API-ul demo (bază temporară) și clientul Vite, apoi rulează testele în browser.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  workers: 1, // testele folosesc aceeași bază de date
  timeout: 45_000,
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['Desktop Chrome'],
    // Alt fus orar decât al României: interfața trebuie să afișeze totuși ora clubului.
    timezoneId: 'America/New_York',
    locale: 'ro-RO',
  },
  webServer: [
    { command: 'npm run demo', cwd: '../backend', url: 'http://localhost:5000/api/health', timeout: 180_000 },
    { command: 'npm run dev -- --port 5173 --strictPort', cwd: '../frontend', url: 'http://localhost:5173' },
  ],
});
