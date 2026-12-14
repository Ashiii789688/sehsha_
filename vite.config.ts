import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    // src/server.ts wraps the server so a crash still shows a friendly page.
    tanstackStart({ server: { entry: "server" } }),
    // Builds the server for wherever it is hosted: Vercel, Netlify, Cloudflare or plain Node.
    command === "build" &&
      nitro({
        routeRules: {
          "/**": {
            headers: {
              "x-content-type-options": "nosniff",
              "x-frame-options": "DENY",
              "referrer-policy": "strict-origin-when-cross-origin",
              "content-security-policy":
                "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
            },
          },
          "/guide": { redirect: "/guide/index.html" },
          // Browsers keep these for a week instead of asking again on every visit.
          "/fonts/**": { headers: { "cache-control": "public, max-age=604800" } },
          "/products/**": { headers: { "cache-control": "public, max-age=604800" } },
          "/site/**": { headers: { "cache-control": "public, max-age=604800" } },
        },
      }),
    viteReact(),
  ],
  css: { transformer: "lightningcss" },
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-query"] },
  server: { host: "::", port: 8080 },
}));
