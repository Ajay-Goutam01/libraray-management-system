import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: Object.fromEntries(
        ["/api", "/health", "/ready"].map((path) => [
          path,
          {
            target: env.BACKEND_PROXY_TARGET || "http://localhost:5000",
            changeOrigin: true,
          },
        ]),
      ),
    },
    build: {
      rollupOptions: { output: { manualChunks: {
        charts: ['recharts'],
        'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        forms: ['react-hook-form', '@hookform/resolvers/zod', 'zod'],
        'ui-primitives': ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu']
      } } },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./tests/setup.js"],
      exclude: ["node_modules/**", "dist/**", "scripts/**", "e2e/**"],
    },
  };
});
