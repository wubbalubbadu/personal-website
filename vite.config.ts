import vinext from "vinext";
import { defineConfig } from "vite";
import fs from "node:fs";
import path from "node:path";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";

const { r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};


// A stylesheet imported straight from two or more client modules becomes a CSS-only chunk: the bundler writes the
// .css but drops the empty .js, while the RSC assets manifest still lists that .js, so every page using it asked for
// a file that is not there (404s, decision 45). After the build, drop manifest entries for chunk files that were
// never written. Only `/_next/static/chunks/*.js` paths that do not exist in dist/client are removed; nothing else
// in the manifest changes, and if either file is missing this does nothing.
function pruneMissingChunkPreloads(root: string) {
  // The RSC build and its SSR child each get a copy of the manifest.
  for (const file of ["dist/server/__vite_rsc_assets_manifest.js", "dist/server/ssr/__vite_rsc_assets_manifest.js"]) {
    pruneManifest(path.join(root, file), path.join(root, "dist/client"));
  }
}
function pruneManifest(manifest: string, client: string) {
  if (!fs.existsSync(manifest) || !fs.existsSync(client)) return;
  const source = fs.readFileSync(manifest, "utf8");
  const prefix = "export default ";
  if (!source.startsWith(prefix)) return;
  let data: unknown;
  try { data = JSON.parse(source.slice(prefix.length).replace(/;?\s*$/, "")); } catch { return; }
  let removed = 0;
  const exists = (url: string) => fs.existsSync(path.join(client, url));
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.filter(item => {
        const gone = typeof item === "string" && /^\/_next\/static\/chunks\/[^/]+\.js$/.test(item) && !exists(item);
        if (gone) removed += 1;
        return !gone;
      }).map(walk);
    }
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item)]));
    }
    return value;
  };
  const pruned = walk(data);
  if (removed) fs.writeFileSync(manifest, prefix + JSON.stringify(pruned, null, 2) + "\n");
}

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      {
        name: "preserve-vinext-link-navigation",
        enforce: "pre",
        apply: "build",
        transform(code: string, id: string) {
          if (!id.replaceAll("\\", "/").endsWith("/vinext/dist/shims/link.js")) return;
          // Preserve the navigation namespace through production chunking.
          // The dynamic import otherwise loses its callable exports.
          return 'import * as linkNavigation from "./navigation.js";\n' +
            'import * as linkRscRequests from "../server/app-rsc-cache-busting.js";\n' +
            code.replaceAll('import("./navigation.js")', 'Promise.resolve(linkNavigation)')
              .replaceAll('import("../server/app-rsc-cache-busting.js")', 'Promise.resolve(linkRscRequests)');
        },
      },
      {
        name: "prune-missing-chunk-preloads",
        apply: "build",
        // Runs after each environment is written and once more after the whole app build; it is a no-op until the
        // manifest exists and once nothing is missing.
        closeBundle() { pruneMissingChunkPreloads(process.cwd()); },
        buildApp: { order: "post", handler() { pruneMissingChunkPreloads(process.cwd()); } },
      },
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});
