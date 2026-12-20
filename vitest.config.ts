import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

// Tests unitaires (Node, Web Crypto natif) : configuration séparée de
// vite.config.ts pour ne pas charger le plugin PWA.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
