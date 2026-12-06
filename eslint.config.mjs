import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      // A leading underscore marks a parameter or binding that is unused on purpose.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/exhaustive-deps": "off",
      "@next/next/no-img-element": "off",
      "react/no-unescaped-entities": "off",
      "prefer-const": "error"
    }
  },
  {
    // jest.mock factories are hoisted above imports, so they must use require().
    // Mocks in tests are loosely typed on purpose.
    files: ["tests/**"],
    rules: { "@typescript-eslint/no-require-imports": "off", "@typescript-eslint/no-explicit-any": "off" },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "prisma/seed.js",
    // Generated Prisma client (gitignored); not project source.
    "src/generated/**",
    // Python virtualenv of the forecasting service (third-party packages).
    "services/**/venv/**",
    // Standalone Node.js utility/migration scripts (CommonJS, not app code):
    "scripts/**",
  ]),
]);

export default eslintConfig;