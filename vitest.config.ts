import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: [
      "node_modules",
      "src/lib/astuDepartments.test.ts",
      "src/lib/portalDirectory.test.ts",
      "src/lib/portalWorkflows.test.ts",
      "src/components/layout/sidebarNavigation.test.ts",
      "src/features/verification/verificationLogic.test.ts",
      "src/features/community/callLogic.test.ts",
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
