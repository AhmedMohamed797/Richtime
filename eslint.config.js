import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/", "coverage/", ".convex/", "convex/_generated/"]),
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    files: ["convex/**/*.{ts,js}"],
    ignores: [
      "convex/catalogDomain.ts",
      "convex/catalogMaintenance.ts",
      "convex/users.ts",
      "convex/media.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(?:^convex/server$|/_generated/server(?:\\.js)?$)",
              importNames: [
                "mutation",
                "internalMutation",
                "mutationGeneric",
                "internalMutationGeneric",
              ],
              message:
                "Register catalog writes through catalogMutation in catalogDomain.ts.",
            },
          ],
        },
      ],
    },
  },
]);
