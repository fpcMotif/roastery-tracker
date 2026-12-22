import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "roastery-tracker",
    compatibilityDate: "2026-11-01",
    compatibilityFlags: [
      "nodejs_compat",
    ],
    entrypoint: "@tanstack/react-start/server-entry",
  },
});
