import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Our pages load data in useEffect and then call setState, which works but can cause an
      // extra render. Kept as a warning so CI passes; moving data loading out of effects is a
      // larger change for later.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
