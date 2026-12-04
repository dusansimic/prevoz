import os from "node:os";
import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

const CI = !!process.env.CI;

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // Owner rule: leave two CPU cores free on a local machine.
      maxWorkers: CI ? undefined : Math.max(1, os.availableParallelism() - 2),
      coverage: {
        provider: "v8",
        include: ["src/**", "worker/**"],
        exclude: [
          "src/lib/srbijavoz-sdk/**",
          "src/components/ui/**",
          "**/*.test.{ts,tsx}",
          "**/*.int.test.{ts,tsx}",
          "src/main.tsx",
          "**/*.d.ts",
        ],
        reporter: ["text", "html", "lcov"],
      },
      projects: [
        {
          extends: true,
          test: {
            name: "unit",
            environment: "node",
            include: ["src/**/*.test.ts", "worker/**/*.test.ts", "test/**/*.test.ts"],
            exclude: ["**/*.int.test.*", "**/node_modules/**"],
          },
        },
        {
          extends: true,
          test: {
            name: "integration",
            environment: "jsdom",
            environmentOptions: { jsdom: { url: "http://localhost/" } },
            include: ["src/**/*.int.test.{ts,tsx}"],
            setupFiles: ["test/setup/integration.ts"],
          },
        },
      ],
    },
  }),
);
