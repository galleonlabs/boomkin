// Ship the immutable upstream procedure for each workflow with the portable skill.
import { workflows } from "../src/workflows.ts";
import catalog from "../catalog/skills.json";

export function pluginWorkflows() {
  return workflows.map(workflow => {
    const pack = catalog.packs.find(p => p.id === workflow.pack && p.skills.includes(workflow.skill));
    if (!pack || !/^[0-9a-f]{40}$/.test(pack.revision)) throw new Error(`Missing reviewed source for ${workflow.id}`);
    return { ...workflow, procedure: `https://raw.githubusercontent.com/${pack.source}/${pack.revision}/${pack.path}/skills/${workflow.skill}/SKILL.md` };
  });
}

if (import.meta.main) await Bun.write(new URL("../plugins/boomkin/skills/boomkin/workflows.json", import.meta.url), JSON.stringify(pluginWorkflows(), null, 2) + "\n");
