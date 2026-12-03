// Fixed ESLint flat config replacing Next.js-specific rules with workspace-appropriate ignores
export default [
  {
    ignores: ["dist/**", "node_modules/**", ".playwright-cli/**", "drizzle/**", "public/assets/aistudio/**"],
  },
  {
    files: ["src/**/*.{ts,tsx}", "server.ts"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
    },
    rules: {
      "no-unused-vars": "off",
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
];
