export const homepage = "https://andrewwilkinson.io/tools/boomkin/";
export const repository = "https://github.com/galleonlabs/boomkin";
export const githubFile = (path: string) => `${repository}/blob/main/${path}`;

// These paths were published by the old GitHub Pages site.
const guides: Record<string, string> = {
  "docs/plugin/": "docs/AGENT-PLUGIN.md",
  "docs/desk/": "docs/DESK.md",
  "docs/setup/": "docs/GETTING-STARTED.md",
  "docs/agents/": "docs/AGENT-INDEX.md",
  "docs/projects/": "docs/PROJECTS.md",
  "docs/workflows/": "docs/WORKFLOWS.md",
  "docs/connections/": "docs/CONNECTIONS.md",
  "docs/providers/": "docs/PROVIDERS.md",
  "docs/strategy/": "site/docs/strategy.md",
  "docs/evidence/": "site/docs/evidence.md",
  "docs/harnesses/": "docs/HARNESSES.md",
  "lab/": "site/docs/strategy.md",
};

export const redirects = new Map([
  ["", homepage],
  ["social.html", homepage],
  ["docs/", githubFile("docs/AGENT-INDEX.md")],
  ...Object.entries(guides).map(([path, file]) => [path, githubFile(file)] as const),
]);
