import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { pluginWorkflows } from "../scripts/plugin-workflows.ts";
import pkg from "../package.json";

const plugin = new URL("../plugins/boomkin/", import.meta.url);
const skill = new URL("skills/boomkin/", plugin);
const { findWorkflow, market } = await import(new URL("scripts/research.mjs", skill).href);
const json = async (path: string, root = plugin) => JSON.parse(await readFile(new URL(path, root), "utf8"));

test("every protocol procedure shipped with the plugin matches its reviewed revision", async () => {
  expect(await json("workflows.json", skill)).toEqual(pluginWorkflows());
  expect((await findWorkflow("aave-health")).procedure).toMatch(/\/[a-f0-9]{40}\/packages\/.*\/SKILL.md$/);
  expect((await findWorkflow("Aave"))[0].protocol).toContain("Aave");
  expect(await findWorkflow("unicornsandrainbows")).toEqual([]);
});

test("all native hosts discover the same release and skill", async () => {
  for (const host of ["claude", "codex", "grok"]) {
    const manifest = await json(`.${host}-plugin/plugin.json`);
    expect(manifest.name).toBe("boomkin");
    expect(manifest.version).toBe(pkg.version);
  }
  const skillText = await readFile(new URL("SKILL.md", skill), "utf8");
  expect(skillText).toContain(`/v${pkg.version}/`);
});

const coinbase = { bid: "1200", ask: "1201", price: "1200.5", time: "2026-12-02T12:00:00Z" };
const kraken = { error: [], result: { XETHZUSD: { b: ["1199"], a: ["1202"], c: ["1201"] } } };

test("USD comparisons retain independent venues, units, retrieval times and last trade time", async () => {
  const result = await market("eth", async (url: string) => url.includes("kraken") ? kraken : coinbase);
  expect(result.currency).toBe("USD");
  expect(result.sources[0].lastTradeAt).toBe(coinbase.time);
  expect(result.sources[1].lastTradeAt).toBeUndefined();
  expect(result.sources[1].bid).toBe("1199");
  expect(Date.parse(result.sources[1].retrievedAt)).toBeGreaterThan(0);
});

test("missing or invalid tickers shrink coverage without manufacturing a second price", async () => {
  const result = await market("ETH", async (url: string) => url.includes("kraken") ? kraken : { ...coinbase, bid: "1500" });
  expect(result.sources[0].unavailable).toBeDefined();
  expect(result.sources[0].bid).toBeUndefined();
  expect(result.sources[1].venue).toBe("Kraken");
  await expect(market("ETH", async () => ({}))).rejects.toThrow("Both public USD feeds");
  await expect(market("DOGE")).rejects.toThrow("Choose BTC");
});

test("host cache symlinks produce the same CLI output as the canonical path", async () => {
  const directory = await mkdtemp(join(tmpdir(), "boomkin-linked-host-"));
  try {
    const entry = join(directory, "research.mjs");
    await symlink(fileURLToPath(new URL("scripts/research.mjs", skill)), entry);
    const proc = Bun.spawn(["node", entry, "find", "aave-health"], { stdout: "pipe" });
    const output = await new Response(proc.stdout).text();
    expect(await proc.exited).toBe(0);
    expect(JSON.parse(output).id).toBe("aave-health");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
