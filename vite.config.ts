import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
    vinext(),
    cloudflare({
      // Diagnostic previews use an isolated, LOCAL-only D1 store.
      // Normal builds/deployments leave the default configuration unchanged.
      ...(process.env.NAGA_DIAG_PERSIST_TO
        ? { persistState: { path: process.env.NAGA_DIAG_PERSIST_TO } }
        : {}),
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
