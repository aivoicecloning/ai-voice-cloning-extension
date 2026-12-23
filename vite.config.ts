import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const src = (path: string) => fileURLToPath(new URL(`src/${path}`, import.meta.url));

/** Shared by the build script and the tests. */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@\/shared\//, replacement: src("shared/") },
      { find: /^@\//, replacement: src("app/") },
    ],
  },
  test: { include: ["src/**/*.test.ts"] },
});
