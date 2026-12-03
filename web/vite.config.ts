import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath, URL } from "node:url";
import { appNameMetaTag } from "./src/lib/app-name";

// Project id for brand-loader.js. Baked at build time so the loader
// in index.html knows which project to fetch /brand.json for. The
// alchemist-customer build pipeline injects this via the
// ALCHEMIST_PROJECT_ID env var; local dev / template defaults to null
// and the loader falls back to template colors gracefully.
const PROJECT_ID = process.env.ALCHEMIST_PROJECT_ID
  ? JSON.stringify(process.env.ALCHEMIST_PROJECT_ID)
  : "null";

export default defineConfig({
  plugins: [
    svelte(),
    {
      // vite's `define` substitutes tokens in the JS module graph but
      // NOT inside index.html's inline <script>, so the brand-loader's
      // `window.ALCHEMIST_PROJECT_ID = __ALCHEMIST_PROJECT_ID__` stayed
      // the literal token → resolved to null → branding never rendered
      // even when ALCHEMIST_PROJECT_ID was set at build. Replace the
      // token directly in the HTML at build time. PROJECT_ID is already
      // a JS literal ("<id>" or null).
      name: "inject-alchemist-project-id",
      transformIndexHtml(html: string) {
        return html.replaceAll("__ALCHEMIST_PROJECT_ID__", PROJECT_ID);
      },
    },
    {
      // The app's own name for the SPA (web/src/lib/app-name.ts), from
      // APP_NAME when Vite starts or builds. The platform sets it on the
      // Builder preview's dev server. A build without it carries no tag,
      // and the sidebar keeps its own fallback.
      name: "inject-app-name",
      transformIndexHtml(html: string) {
        const tag = appNameMetaTag(process.env.APP_NAME);
        return tag ? html.replace(/<\/head>/i, `    ${tag}\n  </head>`) : html;
      },
    },
  ],
  // App is served under /app on the combined Vercel deploy
  base: "/app/",
  resolve: {
    // SvelteKit-style `$lib` alias. The template uses plain Vite (not
    // SvelteKit) but code + docstrings reference `$lib/...` imports.
    // Without this alias `vite build` fails to resolve them.
    // Points at web/src/lib.
    alias: {
      $lib: fileURLToPath(new URL("./src/lib", import.meta.url)),
    },
  },
  define: {
    // Available in index.html via the inline script that wires
    // window.ALCHEMIST_PROJECT_ID. Surfaces as a string literal so
    // an unset value lands as JS `null` (not `undefined`).
    __ALCHEMIST_PROJECT_ID__: PROJECT_ID,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    // SSR kernel islands runtime (see .claude/rules/ssr.md). A second,
    // independent entry: the SPA (index.html -> src/main.ts) is unchanged,
    // and src/islands/entry.ts builds into its own chunk.
    manifest: true,
    rollupOptions: {
      input: {
        // Once `input` is set Vite no longer finds index.html by itself.
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        islands: fileURLToPath(new URL("./src/islands/entry.ts", import.meta.url)),
      },
    },
  },
  server: {
    port: 5273,
    // Allow E2B preview hosts (Vite rejects unknown Hosts by default).
    allowedHosts: [".e2b.app", ".localhost", ".local"],
    // Hot reload through Chipp's authenticated preview proxy.
    // Env-gated: the platform sets VITE_HMR_PUBLIC=1 behind the proxy.
    ...(process.env.VITE_HMR_PUBLIC
      ? { hmr: { protocol: "wss" as const, clientPort: 443 } }
      : {}),
    proxy: (() => {
      // VITE_API_PROXY lets the embedding harness override where the
      // SPA proxies /api + /auth + /health. Defaults to :8000.
      const target = process.env.VITE_API_PROXY || "http://localhost:8000";
      return {
        "/api": {
          target,
          changeOrigin: true,
          ws: true,
        },
        "/auth": {
          target,
          changeOrigin: true,
        },
        "/health": {
          target,
          changeOrigin: true,
        },
      };
    })(),
  },
});
