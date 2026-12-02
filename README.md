# Boomkin

**Ask your agent about crypto. Get the numbers and where they came from.**

Boomkin gives Claude Code, Codex and Grok Build the same DeFi research tools. Compare a spot price across exchanges, work out what a wallet paid in fees, or inspect how close an Aave loan is to liquidation. Each protocol workflow tells your agent which contracts or endpoints to read, which inputs it needs and what evidence belongs in the answer.

[65 research workflows](docs/WORKFLOWS.md) · [Plugin guide](docs/AGENT-PLUGIN.md) · [Releases](https://github.com/galleonlabs/boomkin/releases)

## Get started

Pick the assistant you already use. The plugin’s local tools need Node.js 22 or later.

| Host | Install |
| --- | --- |
| Claude Code | `claude plugin marketplace add galleonlabs/boomkin` then `claude plugin install boomkin@galleon-boomkin` |
| Codex | `codex plugin marketplace add galleonlabs/boomkin` then `codex plugin add boomkin@galleon-boomkin` |
| Grok Build | `grok plugin install 'galleonlabs/boomkin#plugins/boomkin'` |

For a chat host that accepts skill instructions, open the [portable skill](plugins/boomkin/skills/boomkin/SKILL.md). It includes a web-only research path.

## First useful task

Start a new chat and ask:

> Use Boomkin to compare ETH/USD on Coinbase and Kraken. Give me the bid, ask and time for each.

Your agent reads the two exchanges independently and links to each source. If one exchange is unavailable, you see which one answered. The price check needs no wallet, exchange account or API key.

## Fees

Market research and workflow lookup are free of Boomkin fees. For an eligible Base or Ethereum swap you can ask for a standard route, or compare it with a partner route that pays Galleon Labs 10 basis points (0.10%) of the input. On 100 USDC that’s 0.10 USDC. You choose the route and sign in your own wallet. CoW Protocol also supports an opt-in 10 bps Ethereum quote under its own partner program. Peer fiat referrals follow Peer’s terms. [Provider terms and treasury](docs/AGENT-PLUGIN.md#partner-terms)

## Optional local tools

For saved research projects and Hermes profiles, install the CLI with `bun install -g boomkin@0.15.0` (Bun 1.3.12+ and Git). The [local desk](docs/DESK.md) and [browser strategy lab](https://galleonlabs.github.io/boomkin/lab/) remain available for previous projects.

## Start from a research template

```bash
boomkin templates
boomkin templates --template wallet-audit --json
boomkin project create --name wallet-review \
  --template wallet-audit --input-file ./inputs.json
boomkin project run --name wallet-review --dry-run
```

Four reviewed templates cover public wallet cost audits, frozen strategy validation, stablecoin income and thesis review. Supply your public account/window or local dataset/rule paths; required fields and defaults are visible before saving. Templates preserve the question and evidence in your own profile. [Inputs and run guide](docs/PROJECTS.md)

## Pick a job

To check whether a token payment arrived, give your agent the expected transfer terms and its transaction hash. The [payment receipt workflow](https://galleonlabs.github.io/boomkin/?workflow=erc20-payment-receipt#agent-start) checks the token, parties, raw amount and block finality.

```bash
boomkin workflows
boomkin workflows --protocol Aave
boomkin workflows --workflow transaction-simulation --json
boomkin onboard --workflow aave-health
```

Workflow discovery runs locally. Each job names its inputs, expected result and provider requirements. Selecting a workflow installs its pack and saves that selection for updates. Already copied skills remain; choose a separate `--directory` for a dedicated profile.

| You want to… | Start with |
| --- | --- |
| Capture market evidence or test a rule | `market-snapshot`, `strategy-backtest` |
| Inspect lending or an exit | `aave-health`, `aave-v4-health`, `morpho-market`, `lido-exit` |
| Review liquidity and routes | `uniswap-position`, `aerodrome-position`, `across-route` |
| Screen income or streaming obligations | `yield-screen`, `sablier-stream`, `superfluid-stream` |
| Review an exact unsigned payload | `unsigned-plan`, `transaction-simulation` |
| Research prediction markets | `prediction-research`, `prediction-resolution` |

[All 65 workflows, inputs and outputs](docs/WORKFLOWS.md)

### Read or install the protocol skill

Every listed workflow names an actual `SKILL.md`: inputs, protocol reads, decision steps, failure handling and the evidence needed to finish. Open a workflow in the [explorer](https://galleonlabs.github.io/boomkin/?workflow=aave-health#workflows) to read the exact skill version reviewed by Boomkin. Its individual install command also works in an agent you already use:

```bash
npx skills add galleonlabs/crypto-defi-skills --skill galleon-aave-position
```

Then ask:

> Use galleon-aave-position to inspect [chain, Aave V3 market and public wallet]. Show the current health factor and a scenario with a 20% collateral-price fall and 30 days of debt interest. Identify missing evidence and keep the plan unsigned.

The installer follows the skill library’s current `main`; Boomkin pins reviewed releases. Both install procedures. Your agent and configured tools perform the protocol reads. You can inspect a workflow’s complete inputs and access requirements locally with `boomkin workflows --workflow aave-health`, before any setup or network request.

## Keep the question and the evidence

Save this public research example as `inputs.json`:

```json
{
  "chain": "Ethereum",
  "asset": "USDC",
  "minimumTvlUsd": "10000000",
  "yieldPreference": "Separate base yield from incentive emissions",
  "limit": 5,
  "question": "What evidence is missing before a deposit decision?"
}
```

```bash
boomkin project create --name stablecoin-yields \
  --workflow yield-screen --input-file ./inputs.json
boomkin project run --name stablecoin-yields --dry-run
boomkin onboard --workflow yield-screen --skip-model-setup
boomkin project run --name stablecoin-yields
boomkin project check --name stablecoin-yields
```

Creation and preview make no model or data calls. Onboarding prepares the selected workflow and preserves your configured model. A live run uses that model and your tools, then saves a separate report, raw sources, hashes and unsigned plan. Checks establish the saved evidence contract; they do not certify economic safety or authorize execution. [Project guide](docs/PROJECTS.md)

## Discover the right provider

```bash
boomkin providers --search simulation --json
boomkin providers --capability Data --access keyless
boomkin providers --provider blockscout
```

The catalog retains reviewed providers from the [skills.eth.sh](https://skills.eth.sh/) directory and existing native connections. Dated sources distinguish authorship, access, cost and authority. Discovery does not install or connect every listed provider. Keyless access can still cost money; wallet and x402 capabilities need separate choices. [Provider guide](docs/PROVIDERS.md)

## Connect your tools

```bash
boomkin connect --provider blockscout
boomkin doctor --live
```

Blockscout adds optional keyless explorer reads. Other supported connections include AIXBT, Alchemy, DeFiLlama, Tenderly and Coinbase account data, each with its own setup and access boundary. Restart Hermes after changing MCP settings.

Hermes owns tools and authentication. MCP tool selection does not constrain its terminal or replace provider-enforced account and spending limits. [Exact prerequisites and connection scope](docs/CONNECTIONS.md)

## Skill packs

Boomkin installs reviewed releases from [crypto-defi-skills](https://github.com/galleonlabs/crypto-defi-skills): agent plans, prediction markets, infrastructure, data, strategy, liquidity, Hyperliquid, lending, staking, yield, tokenized assets, routing, derivatives, portfolio, security, payments and governance.

Each pack installs independently. The [catalog](catalog/skills.json) pins its package, version, immutable source commit and expected skills. Installation checks the copied supporting files; later integrity checks reveal missing or modified instructions and scripts.

Fresh onboarding includes all 17 packs. Repeated `--pack` options choose fewer; updates preserve that selection and future packs remain opt-in. Hermes supplies the native runtime, sessions, memory and model setup. [Other harnesses](docs/HARNESSES.md) receive portable skills only.

## Updates and recovery

```bash
bun install -g boomkin@0.15.0
boomkin check --directory "$HOME/.boomkin/hermes"
boomkin update --directory "$HOME/.boomkin/hermes"
boomkin doctor --directory "$HOME/.boomkin/hermes" --live
```

Update Boomkin, selected skill packs and Hermes separately. Preserve local skill edits before updates. [Updates, backups and recovery](docs/UPDATES.md)

## ChatGPT authentication

Use `boomkin chatgpt --action login` and `--action status` for native Hermes ChatGPT OAuth. Model selection stays with Hermes. [The authentication guide](docs/CHATGPT.md) distinguishes sign-in, partner plan consent and verified usage attribution.

## Contributing

Bug reports, clearer guides and focused pull requests are welcome. [Contributing guide](CONTRIBUTING.md) · [Issues](https://github.com/galleonlabs/boomkin/issues) · [Private security reporting](SECURITY.md)

### Local development

```bash
bun install --frozen-lockfile
bun run check
bun run build
```

Run the [change-specific checks](CONTRIBUTING.md#work-locally) before a pull request. Agents can start with [the documentation index](docs/AGENT-INDEX.md) and [AGENTS.md](AGENTS.md).

## License and credit

[MIT licensed](LICENSE). Created by [Andrew Wilkinson](https://andrewwilkinson.io) and [Galleon Labs](https://github.com/galleonlabs). Preserve copyright and license notices when reusing the project; [attribution guidance](ATTRIBUTION.md) includes an optional credit line. Find Andrew on [GitHub](https://github.com/ADWilkinson) and [X](https://x.com/andrewwilkinson), or [sponsor his open-source work](https://github.com/sponsors/ADWilkinson).

Documentation copy controls were inspired by [Rare UI](https://www.rareui.com/components/code-block) and implemented independently.
