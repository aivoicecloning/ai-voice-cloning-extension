import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/", "release/", "public/", "test-results/"]),
  { files: ["src/**/*.{ts,tsx}"], extends: [tseslint.configs.recommended, reactHooks.configs.flat.recommended] },
  {
    // Pages can do nothing but ask the worker, see README.md.
    files: ["src/app/**/*.{ts,tsx}", "src/content/**/*.ts"],
    rules: { "no-restricted-globals": ["error", "fetch", "XMLHttpRequest", "WebSocket", "EventSource"] },
  },
]);
