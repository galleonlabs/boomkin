# Website delivery

[Boomkin on Andrew’s website](https://andrewwilkinson.io/tools/boomkin/) owns the public product page and install actions. The personal-website repository owns its rendering, metadata and sitemap. The [plugin guide](AGENT-PLUGIN.md) and [workflow catalog](WORKFLOWS.md) are maintained here.

The old GitHub Pages deployment serves immediate redirects. The root points to the product page, guides point to their corresponding repository documents, and known workflow query links land on the matching workflow row. Each redirect includes a canonical URL and a clickable fallback. GitHub Pages serves static HTML, so the redirects use a zero-delay refresh.

The original release manifest, catalog and provider JSON, strategy fixtures, license and share image remain on their previous paths. The Pages workflow publishes the migration artifact from main.

```sh
bun run build:site
bun run check:site
bun run serve:site
```

Inspect the legacy routes under `http://127.0.0.1:4177/boomkin/`. After deployment compare the [release revision](https://galleonlabs.github.io/boomkin/release.json) to the intended commit and follow a root, guide and workflow URL in a browser.

For local strategy simulations from this checkout, run `bun run preview:lab` and open `http://127.0.0.1:4177/boomkin/lab/`. The preview builds into `site-preview/`. Only the migration artifact in `site-dist/` is published.
