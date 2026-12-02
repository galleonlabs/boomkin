import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { homepage, githubFile, redirects } from "./pages-migration.ts";
import workflows from "../catalog/workflows.json";
import pkg from "../package.json";

const root = resolve(import.meta.dir, "../site-dist");
const read = (path: string) => readFile(resolve(root, path), "utf8");
let rootHtml = "";
for (const [path, target] of redirects) {
  const html = await read(path.endsWith(".html") ? path : path + "index.html");
  if (!html.includes(`<link rel="canonical" href="${target}">`) || !html.includes(`content="0; url=${target}"`) || !html.includes(`<a href="${target}">`)) {
    throw new Error(`Missing destination or fallback for /${path}`);
  }
  if (target.startsWith(githubFile(""))) await readFile(resolve(import.meta.dir, "..", target.slice(githubFile("").length)));
  if (!path) rootHtml = html;
}
function follow(search: string, hash: string) {
  let result = "";
  const script = rootHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!script) throw new Error("Missing legacy workflow routing");
  runInNewContext(script, { URLSearchParams, location: { search, hash, replace(value: string) { result = value; } } });
  return result;
}
const guide = await readFile(resolve(import.meta.dir, "../docs/WORKFLOWS.md"), "utf8");
for (const { id } of workflows.workflows) {
  if (follow("?workflow=" + id, "#workflows") !== githubFile("docs/WORKFLOWS.md") + "#workflow-" + id || !guide.includes(`id="workflow-${id}"`)) throw new Error(`Broken workflow destination for ${id}`);
}
if (follow("?workflow=https://example.net", "") !== homepage) throw new Error("Unknown workflows must go to the product page");
const release = JSON.parse(await read("release.json"));
if (release.version !== pkg.version || release.homepage !== homepage || !/^[0-9a-f]{40}$/.test(release.revision)) throw new Error("Invalid migration release manifest");
for (const path of ["assets/catalog.json","assets/providers.json"]) {
  const data = JSON.parse(await read(path));
  if (data.revision !== release.revision || data.release !== pkg.version) throw new Error(`Stale feed: ${path}`);
}
console.log(`Verified ${redirects.size} redirects, ${workflows.workflows.length} workflow links and release feeds.`);
