import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 30000,
    env: { NODE_ENV: 'test', RAZORPAY_KEY_SECRET: 'test_secret_key', RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' },
  },
});
