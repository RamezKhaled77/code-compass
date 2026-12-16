import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import reactRefresh from "eslint-plugin-react-refresh";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    plugins: {
      "react-refresh": reactRefresh,
    },
    rules: {
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true, allowExportNames: ["metadata", "viewport"] },
      ],
      "@typescript-eslint/no-unused-vars": "off",
      // Browser storage and media queries are synchronized after SSR hydration.
      "react-hooks/set-state-in-effect": "off",
      // The App Router root layout loads these fonts for every route.
      "@next/next/no-page-custom-font": "off",
    },
  },
  {
    files: ["src/shared/components/ui/**/*.tsx"],
    rules: {
      // Generated shadcn skeletons intentionally randomize their placeholder widths.
      "react-hooks/purity": "off",
    },
  },
  {
    files: ["src/shared/lib/cpp-interpreter.ts"],
    rules: {
      // Interpreter values deliberately model a dynamic C++ runtime.
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  eslintPluginPrettier,
  globalIgnores([
    ".next/**",
    "node_modules/**",
    ".venv/**",
    "out/**",
    "next-env.d.ts",
    "dist/**",
    ".output/**",
    ".vinxi/**",
    ".opencode/**",
    ".impeccable/**",
  ]),
]);
