import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  base: process.env.PUBLIC_PATH || "./",
  server: {
    open: true,
    allowedHosts: ["localhost", ".163.com"],
    host: "0.0.0.0",
  },
  build: {
    outDir: "dist",
  },
});
