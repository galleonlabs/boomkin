# Contributing to Boomkin

Bug reports, documentation improvements, provider fixes and focused pull requests are welcome. You do not need a funded wallet or a paid model account to work on Boomkin.

[Try Boomkin](https://andrewwilkinson.io/tools/boomkin/) · [Get started](docs/GETTING-STARTED.md) · [Report a bug](https://github.com/galleonlabs/boomkin/issues) · [Security policy](SECURITY.md)

## Find the right home

Boomkin owns onboarding, profiles, provider discovery, research projects and verified skill installation. Protocol procedures belong in [crypto-defi-skills](https://github.com/galleonlabs/crypto-defi-skills); Hermes owns the agent loop, model adapters, memory and scheduling. Agents can use [the documentation index](docs/AGENT-INDEX.md) and [repository routing](AGENTS.md) to find the owning files.

For a larger addition, open an issue describing the user need and proposed scope. Small fixes and clearer documentation can go straight to a pull request.

## Work locally

Use Bun 1.3.12 and Git:

```bash
git clone https://github.com/galleonlabs/boomkin.git
cd boomkin
bun install --frozen-lockfile
bun run gate
```

`bun run gate` is the required CI gate: typecheck, the boundary tests in `test:gate`, build, the clean-install smoke, and the website build and link check. `test:gate` holds only tests for catalog validation, source pins, copied-file integrity, network and interrupted-install failure paths, credential and financial-authority boundaries, the local desk API, the CI workflow and the agreement between shipped text and the code. `bun run test` runs every file in `test/` and is optional.

Cover new behaviour with the user journey it changes: extend `scripts/smoke.ts` for install, update and selection, or `scripts/check-site.ts` for the website. Add a contract test to `test:gate` only for a new trust, integrity or failure boundary, and include its failure path. Avoid unit tests for internal details.

| Change | Additional validation |
| --- | --- |
| Installer, catalog or harness adapter | `bun run smoke` checks fresh installs, updates, independent pack selection and that each pinned helper offers the flags Boomkin's briefs and guides name. CI runs the same smoke check on trusted pull requests |
| Catalog pin authenticity | `bun scripts/catalog-freshness.ts --verify` checks each pin against upstream `galleon-*-skills@*` release tags. Pull requests that touch `catalog/**` run this job |
| Native Hermes integration | `python3 scripts/hermes-native-smoke.py --hermes /absolute/path/to/hermes`; CI exercises the reviewed runtime |
| Local desk | `bun run build`; `bun run boomkin desk --no-open --directory /absolute/test/profile`; inspect first use, all three jobs, sources, exports, cancel/restart and desktop/mobile behavior |
| Documentation or website | `bun run check` rejects a `boomkin` example the CLI would refuse, a count, version or commit that differs from the catalogs and code, and a skill, script, file, link or anchor that does not exist. Regenerate the workflow guide after catalog changes with `bun scripts/workflow-docs.ts --write`, then run `bun run build:site` and `bun run check:site` for rendered guides and links |
| Product page migration | Follow the legacy homepage, guide and workflow links, check the public release revision, and exercise the local lab when its source changes. See [WEBSITE.md](docs/WEBSITE.md). |

The native smoke uses a temporary profile and local mock MCP. Its optional `--public` flag adds keyless CoinGecko discovery. Validation must not authenticate paid services, call a model, create a wallet or submit a financial action.

## Add or update a skill pack

Update [catalog/skills.json](catalog/skills.json) with the published npm identity and version, immutable monorepo source revision, package path and expected skills. Follow the existing entries, including the foundation packs' distinct package and skill names.

A catalog pin change is verified by two pull-request checks. CI runs `bun run smoke` against the proposed catalog; a mis-pinned version, nonexistent revision, or skill list that does not match the installed set fails the pull request rather than a consumer's `boomkin update`. Catalog freshness `--verify` additionally requires each pinned `(package, version)` to be a published upstream release tag whose commit equals the pinned revision. Confirm the public release exists. A newer upstream tag is reported by the scheduled freshness job; it does not rewrite the catalog. Repinning remains a reviewed change. Packs need an open-source license, valid Agent Skills files, self-contained references, documented prerequisites and explicit limits on financial actions. Keep each pack independently selectable.

## Add a provider or harness

Reuse official tools and native authentication. Document the primary source, supported versions, configuration location and permission scope. For a harness adapter, include its upstream installer agent ID and verified discovery directory.

Provider discovery can describe a sourced tool without making it a native connection. Keep [catalog/providers.json](catalog/providers.json), [provider guidance](docs/PROVIDERS.md) and [connection scope](docs/CONNECTIONS.md) aligned. Record authorship, review date, cost and authority independently; a keyless endpoint can still be paid.

Use fixtures or temporary profiles to exercise failures without real credentials. Preserve user instructions and unrelated settings. File installation, tool discovery, authenticated access and transaction execution are different outcomes; report only what the checks establish.

## Publish to npm

Source-only changes release by merge. A CLI, catalog, guide, desk or copied-resource change also needs a new `boomkin` version: bump `package.json` and every `boomkin@X.Y.Z` reference, date the changelog heading, merge to `main` and wait for CI on that commit. Then publish through the `publish.yml` workflow, which authenticates with npm trusted publishing and uses no npm token. It runs only from `main`, requires successful CI on the exact commit and refuses an existing version. Check first with the default dry run:

```bash
gh workflow run publish.yml -R galleonlabs/boomkin
gh workflow run publish.yml -R galleonlabs/boomkin -f dry_run=false
```

Verify the registry `gitHead`, archive integrity and resources independently, then publish the GitHub release tag `v<version>` on that commit. npm can return 404 for about a minute after a publish.

**First release under trusted publishing:** the owner creates the trusted publisher with 2FA, then the release must follow within 2 days, because npm expires a configuration that has not completed a publish by then. A 2FA-bypass token cannot do this. From the home directory, not the personal workspace, whose `.npmrc` would override the login:

```bash
U=$(mktemp); npm login --userconfig "$U" --auth-type=web && npm trust github boomkin --userconfig "$U" --repo galleonlabs/boomkin --file publish.yml --env npm-release --allow-publish --yes; rm -f "$U"
```

Once that release has landed, set the package's npm **Settings → Publishing access** to "Require two-factor authentication and disallow tokens".

If Actions is unavailable, stage from a clean, trusted local clone after `bun run build` with `npx -y npm@11.21.1 stage publish --access public --ignore-scripts`; it goes live only when the owner approves it with 2FA on npmjs.com. npm removes direct publishing by 2FA-bypass tokens around January 2027.

## Send a pull request

Describe the user-visible change, why it is needed and the checks you ran. For a bug, include a small reproduction and expected behavior. Add journey or contract coverage when behavior or a failure boundary changes; documentation fixes need proportionate checks.

Keep secrets, private profiles and generated artifacts out of commits. Report vulnerabilities through the [security policy](SECURITY.md), rather than a public issue.

Boomkin is [MIT licensed](LICENSE). Contributions are provided under the same license.

## Credit and reuse

Retain existing authorship and license notices in contributions and derived work. [ATTRIBUTION.md](ATTRIBUTION.md) explains MIT notice requirements and offers an optional visible credit line.
