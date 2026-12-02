import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import pkg from "../package.json";
import catalogFile from "../catalog/skills.json";
import registry from "../catalog/workflows.json";
import templates from "../catalog/templates.json";
import { parseCatalog } from "../src/core.ts";
import { providerCatalog } from "../src/provider-catalog.ts";
import { checkWorkflowDocs } from "./workflow-docs.ts";
import { githubFile, homepage, redirects } from "./pages-migration.ts";

const root = resolve(import.meta.dir, "..");
const output = join(root, "site-dist");
const revision = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const stamp = { release: pkg.version, revision };
async function write(path: string, body: string) {
  await mkdir(dirname(join(output, path)), { recursive: true });
  await writeFile(join(output, path), body);
}
const json = (data: unknown) => JSON.stringify(data, null, 2) + "\n";
await checkWorkflowDocs();
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

// A zero-delay refresh works without JavaScript. Historical workflow queries
// and guide fragments get a more precise destination in script-capable clients.
for (const [path, target] of redirects) {
  const routing = path === "" ? `
const workflow = new URLSearchParams(location.search).get("workflow");
const ids = ${JSON.stringify(registry.workflows.map(workflow => workflow.id))};
if (ids.includes(workflow)) destination = "${githubFile("docs/WORKFLOWS.md")}#workflow-" + workflow;
else if (location.hash === "#workflows" || location.hash === "#packs") destination = "${githubFile("docs/WORKFLOWS.md")}";
` : target.startsWith("https://github.com/") ? "destination += location.hash;" : "";
  await write(path.endsWith(".html") ? path : path + "index.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boomkin has moved</title><link rel="canonical" href="${target}">
<script>let destination = ${JSON.stringify(target)};${routing}location.replace(destination);</script>
<meta http-equiv="refresh" content="0; url=${target}"></head>
<body><p><a href="${target}">Continue to ${target === homepage ? "Boomkin on Andrew Wilkinson’s website" : "the Boomkin guide on GitHub"}</a>.</p></body></html>\n`);
}
await write("404.html", `<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><h1>Page not found</h1><p><a href="${homepage}">Visit Boomkin</a> or <a href="${githubFile("docs/AGENT-INDEX.md")}">browse the guides</a>.</p></html>\n`);

// Preserve machine-readable feeds, attribution and assets referenced in old shares.
const provenance = JSON.parse(await readFile(join(root, "site/vendor/provenance.json"), "utf8"));
for (const path of ["data", "vendor"]) await cp(join(root, "site", path), join(output, path), { recursive: true });
for (const [path, expected] of Object.entries(provenance.files)) {
  const digest = createHash("sha256").update(await readFile(join(output, path))).digest("hex");
  if (digest !== expected) throw new Error(`Strategy resource changed: ${path}`);
}
await write("assets/catalog.json", json({ schemaVersion: 1, ...stamp, packs: parseCatalog(catalogFile).packs, workflows: registry.workflows, templates: templates.templates }));
await write("assets/providers.json", json({ ...providerCatalog, ...stamp }));
for (const file of ["social.png", "favicon.svg"]) await cp(join(root, "site/assets", file), join(output, "assets", file));
await write("release.json", json({ version: pkg.version, revision, strategy: provenance, homepage }));
await write("llms.txt", await readFile(join(root, "llms.txt"), "utf8"));
await write("robots.txt", "User-agent: *\nAllow: /\nSitemap: https://andrewwilkinson.io/sitemap.xml\n");
// The old sitemap lists the migrated URLs so crawlers revisit the redirects.
const origin = "https://galleonlabs.github.io/boomkin/";
await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...redirects.keys()].map(path => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>\n`);
await write(".nojekyll", "");
console.log(`Built ${redirects.size} migration routes and the published data feeds for ${revision}.`);
