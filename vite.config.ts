import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: { __DEV_TOOLS__: mode !== "production" },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
}));
