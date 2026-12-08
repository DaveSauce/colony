// Lint configuration and the core guard rails (design: docs/designs/barn_spike.md, file 5).
import tseslint from "typescript-eslint";
import { builtinModules } from "node:module";

const nodeBuiltins = builtinModules.filter((m) => !m.startsWith("_"));

const coreImports = {
  patterns: [
    { group: ["react", "react-*", "react/*"], message: "The core has no UI code." },
    { group: ["node:*"], message: "The core has no platform code." },
    { group: ["**/web/**", "**/web"], message: "The core must not import the web UI." },
    { group: ["**/runner/**", "**/runner"], message: "The core must not import the runner." },
  ],
  paths: nodeBuiltins.map((name) => ({ name, message: "The core has no platform code." })),
};

const coreGlobals = ["window", "document", "localStorage", "process", "Date", "crypto", "performance", "globalThis"].map(
  (name) => ({ name, message: "The core has no clock, platform or global access." }),
);

const mathRule = (allowed) => [
  "error",
  {
    selector: `MemberExpression[object.name='Math'][property.name!=/^(${allowed})$/]`,
    message: "Only Math functions that give the same result in every engine are allowed in the core.",
  },
  {
    selector: "MemberExpression[object.name='Math'][computed=true]",
    message: "Computed Math access is not allowed in the core.",
  },
];

export default tseslint.config(
  { ignores: ["dist", "runs", "node_modules", "docs", ".egm", ".claude"] },
  ...tseslint.configs.recommended,
  { files: ["**/*.{ts,tsx}"] },
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", coreImports],
      "no-restricted-globals": ["error", ...coreGlobals],
      "no-restricted-syntax": mathRule("min|max|floor|round|abs|sqrt"),
    },
  },
  {
    files: ["src/core/rng.ts"],
    rules: { "no-restricted-syntax": mathRule("min|max|floor|round|abs|sqrt|imul") },
  },
  {
    files: ["src/runner/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["react", "react-*", "react/*"], message: "The runner has no UI code." },
            { group: ["**/web/**", "**/web"], message: "The runner must not import the web UI." },
          ],
        },
      ],
    },
  },
  {
    files: ["src/web/**/*.{ts,tsx}"],
    ignores: ["src/web/App.tsx", "src/web/dev/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["node:*"], message: "The web UI has no Node code." },
            { group: ["**/runner/**", "**/runner"], message: "The web UI must not import the runner." },
            {
              group: ["**/core/types", "**/core/types.ts"],
              importNames: ["State"],
              message: "The UI reads PlayerView, never State.",
            },
          ],
        },
      ],
    },
  },
);
