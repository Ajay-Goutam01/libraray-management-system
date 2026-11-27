import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      JWT_ACCESS_SECRET: "unit-test-access-secret-not-for-deployment-000000",
      JWT_REFRESH_SECRET: "unit-test-refresh-secret-not-for-deployment-00000",
    },
  },
});
