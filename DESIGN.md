# Boomkin design

Boomkin runs inside the visitor’s agent. The homepage gets them from their host of choice to their first live market comparison. Keep the install command, first question and expected evidence visible together.

## Source of truth

- Public site: `site/assets/style.css`, `site/index.html`, `site/lab/index.html` and their JavaScript modules.
- Local desk: `desk/`; scoped API and evidence states in [docs/DESK.md](docs/DESK.md).
- Documentation layout and code controls: `scripts/build-site.ts` and `scripts/docs-code.ts`.
- Workflow and pack content: `catalog/`; regenerate [the workflow guide](docs/WORKFLOWS.md) after catalog changes.

Nothing renders under 12px. Headings state the job plainly; no kicker labels, numbered step decoration or staged fragment headlines.

Use the existing charcoal, pale paper, acid-yellow actions, Manrope typography and ruled rows. Reuse nearby CSS variables and layout primitives; concrete values live in the stylesheets. Preserve the self-hosted font's SIL license. Use spacing and alignment before adding containers or decoration.

## Interaction and evidence

Give each view one primary action. Keep exact skill sources, input requirements, provider access and copyable commands close to the decision. Search, empty, loading and failure states must offer a useful next step. Keep the desk's saved history and cancellation visible; preserve selected-run identity in comparisons and follow-ups.

Charts and metrics identify their asset, units, source, observation/retrieval time and coverage. Dated examples and synthetic data retain their labels. Missing observations stay unavailable. A preview, simulation or installed procedure does not imply account access, financial execution or future performance.

## Responsive and accessible behavior

Use labeled native controls, visible focus, landmarks and a coherent heading order. Preserve keyboard access to the host picker, workflow selection state, live progress and manual copy fallback. Respect reduced motion. Commands, tables and long source identities scroll or wrap inside their content area; mobile pages must not widen to fit them.

After changing UI, inspect affected desktop and mobile views, keyboard travel and error/empty states. Run the native checks and verify the serving revision using [docs/WEBSITE.md](docs/WEBSITE.md). Current rendered behavior is the acceptance surface; old captures are not a separate design authority.

## Existing-agent onboarding

Lead with the host picker and one question visitors can ask as soon as they open a chat. Show install commands in copyable code blocks. Keep shell-capable Grok Build and hosted Grok instructions distinct. Use the existing charcoal, paper and acid-yellow palette, with Manrope for text and monospace for commands. Native controls stay at least 16px on mobile.

Link the workflow catalog and its protocol-level access requirements from the same page. Visitors can use the optional desk and lab from the docs. No personal inputs belong in the installation path.
