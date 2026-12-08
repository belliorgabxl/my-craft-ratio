import { defineConfig } from '@playwright/test';

/** E2E หลายผู้ใช้ — ใช้ Chrome ในเครื่อง; จะเปิด npm run dev ให้ถ้ายังไม่ได้รัน */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173', channel: 'chrome', viewport: { width: 1280, height: 800 } },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
});
