/**
 * Zero-dependency frontend test runner using esbuild (bundled with Vite) and Node's
 * built-in test runner (node --test). Compatible with Node 20 and Node 22.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { build } from "esbuild";

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(resolve(tmpdir(), "caw-fe-tests-"));
const outFile = resolve(outDir, "regressions.test.mjs");

try {
  await build({
    entryPoints: [resolve(frontendDir, "scripts/regressions.test.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: outFile,
    external: ["node:*"],
    define: {
      "import.meta.env": JSON.stringify({
        VITE_API_BASE_URL: "http://127.0.0.1:8000",
      }),
    },
  });

  const result = spawnSync(process.execPath, ["--test", outFile], {
    stdio: "inherit",
    cwd: frontendDir,
  });
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
