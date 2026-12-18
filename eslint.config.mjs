import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...tseslint.configs.recommended,
  {
    rules: {
      // The project uses the App Router and has no legacy pages/ directory.
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  {
    files: ["server/**/*.ts", "shared/**/*.ts"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["client/**/*.{js,jsx,ts,tsx}"],
    settings: {
      "@next/next/rootDir": ["client/"],
    },
  },
  globalIgnores([
    ".agents/**",
    ".codex/**",
    "**/node_modules/**",
    "client/.next/**",
    "client/out/**",
    "server/dist/**",
    "shared/dist/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "client/next-env.d.ts",
  ]),
]);
