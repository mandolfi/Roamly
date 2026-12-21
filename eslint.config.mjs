// ESLint 9 flat config for Next.js 15.
//
// eslint-config-next@15.1 still ships legacy (eslintrc) presets, so they are
// bridged through FlatCompat from @eslint/eslintrc (a dependency of ESLint 9
// itself). When eslint-config-next gains native flat exports, replace the
// compat layer with direct imports of "eslint-config-next/core-web-vitals"
// and "eslint-config-next/typescript".
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "build/**",
      "coverage/**",
      "next-env.d.ts",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
];

export default eslintConfig;
