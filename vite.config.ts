import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  // Integration tests send preview-style Host headers to the local server
  preview: process.env.CF_TEST_PREVIEW_HOSTS ? { allowedHosts: [".esepineda.workers.dev"] } : {},
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
      // Local development and tests never reach production resources
      remoteBindings: false,
      // Integration tests point this at a throwaway directory
      persistState: process.env.CF_PERSIST_TO ? { path: process.env.CF_PERSIST_TO } : true,
    }),
  ],
});
