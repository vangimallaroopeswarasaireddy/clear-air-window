/**
 * Post-build helper: copies dist/index.html to each SPA route directory
 * (e.g. dist/dashboard/index.html, dist/features/index.html) and dist/404.html
 * so direct loads and page refreshes work cleanly on static CDNs (including
 * AWS Amplify Gen 3 monorepos) even when custom rewrite rules are not applied.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(frontendDir, "dist");
const sourceHtml = resolve(distDir, "index.html");

const spaRoutes = [
  "features",
  "about",
  "contact",
  "developers",
  "terms",
  "privacy",
  "credits",
  "dashboard",
  "compare",
  "map",
  "analytics",
  "recommendations",
  "methodology",
  "admin",
];

for (const route of spaRoutes) {
  const routeDir = resolve(distDir, route);
  mkdirSync(routeDir, { recursive: true });
  copyFileSync(sourceHtml, resolve(routeDir, "index.html"));
}

copyFileSync(sourceHtml, resolve(distDir, "404.html"));
console.log(
  `Copied SPA entry HTML for ${spaRoutes.length} routes + 404.html into dist/.`,
);
