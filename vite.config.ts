/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Which manager the dev server talks to. Set VITE_MANAGER_HOST (host:port) in
  // .env.local, or in .env.<name>.local and start with `npm run dev -- --mode <name>`.
  // See .env.example.
  const managerHost = loadEnv(mode, process.cwd()).VITE_MANAGER_HOST;

  if (mode !== "production" && mode !== "test" && !managerHost) {
    console.warn(
      "\n⚠ VITE_MANAGER_HOST is not set: the dev server has no manager to connect to. See .env.example.\n",
    );
  } else if (managerHost) {
    console.log(`\n→ Proxying /websocket/stomp to manager at ${managerHost}\n`);
  }

  return {
    plugins: [react(), tailwindcss()],
    build: {
      // Target older Chromium engines used by Smart TVs
      target: ["chrome60", "safari12"],
    },
    base: "/webapp/",
    test: {
      // jsdom gives tests browser globals (window, atob, localStorage)
      environment: "jsdom",
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      proxy: managerHost
        ? {
            "/websocket/stomp": {
              target: `ws://${managerHost}`,
              ws: true,
              changeOrigin: true,
            },
          }
        : undefined,
    },
  };
});
