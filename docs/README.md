# PyneTS documentation

The public docs live in this directory and publish at <https://hoox.sh/pyne-ts/docs>. They are Mintlify-style MDX (`docs.json` + one `.mdx` per page), synced into the landing site by `hoox-landing-page/scripts/sync-product-docs.mjs` (landing-page wiring lives there).

## Layout

```
docs/
  index.mdx                 Hub — pick a track
  enduser/                  End User track
    index.mdx               Track hub
    getting-started/        installation · quick-start · concepts
    guides/                 evaluating-scripts · streaming · providers ·
                            strategies · libraries · parsing · cli · troubleshooting
    reference/              glossary · faq
  reference/                Reference track
    runtime.mdx             Runtime contract
    compile.mdx             JS compile (mode: compile | auto)
    public-api.mdx          Exhaustive export list
    parity.mdx              Python parity workflow + snapshot
    missing-features.mdx    What still differs from Python
  devops/                   DevOps track
    index.mdx               Track hub
    local-development.mdx   Clone → green CI locally
    architecture.mdx        Module map + dependency rules
    testing.mdx             Suite layout, parity harness, coverage
    ci-cd.mdx               ci / docker / publish / release workflows
    grammar.mdx             ANTLR regeneration from PYNE .g4
    release.mdx             Release runbook (npm / binaries / docker / deb / rpm)
    distribution.mdx        Channels + verification + AGPL obligations
  install.mdx …             Legacy stub path → kept as redirects into the new tree
  assets/                   CLI screenshots used by the README
```

## URL map

The site base is `/pyne-ts/docs`. Stubs exist at the old flat paths (`install`, `cli`, `runtime`, `compile`, `parity`, `missing-features`) and link to the new locations; `docs.json` also carries `redirects` for Mintlify.

| Page                 | URL                                                               |
| -------------------- | ----------------------------------------------------------------- |
| Hub                  | https://hoox.sh/pyne-ts/docs                                      |
| Installation         | https://hoox.sh/pyne-ts/docs/enduser/getting-started/installation |
| Quick start          | https://hoox.sh/pyne-ts/docs/enduser/getting-started/quick-start  |
| Core concepts        | https://hoox.sh/pyne-ts/docs/enduser/getting-started/concepts     |
| CLI                  | https://hoox.sh/pyne-ts/docs/enduser/guides/cli                   |
| Runtime contract     | https://hoox.sh/pyne-ts/docs/reference/runtime                    |
| JS compile           | https://hoox.sh/pyne-ts/docs/reference/compile                    |
| Public API           | https://hoox.sh/pyne-ts/docs/reference/public-api                 |
| Parity               | https://hoox.sh/pyne-ts/docs/reference/parity                     |
| DevOps hub           | https://hoox.sh/pyne-ts/docs/devops                               |
| Parity status (repo) | [`../PARITY.md`](../PARITY.md)                                    |
| PyneTS repo          | https://github.com/hoox-sh/pyne-ts                                |

LLM entry points: [`llm.txt`](./llm.txt) (plain-text page index) and [`llms.txt`](./llms.txt) (llmstxt.org site map). Keep both in sync when adding pages.

Current parity snapshot: **PYNE 0.7.6** — **942/942** registered builtins resolve; see [`../PARITY.md`](../PARITY.md), which is the authority, and `../CHANGELOG.md` for per-release deltas.

Writing rules: `pynescript/docs/WRITING.md` (tone, structure, frontmatter). Package facts come from `package.json`; do not hand-copy versions into prose.

Old in-repo location of these pages — `pynescript/docs/pyne/pynets/` — is the legacy copy from before the rename to `@hoox-sh/pyne-ts`. It is kept read-only for reference and is pending retirement; do not edit it or add pages there. Landing-page sync consumes this directory.

The `assets/` directory holds the CLI screenshots referenced by the top-level README.

## Authoring checklist for a new page

1. Frontmatter: `title`, `description` (one sentence, SEO-grade).
2. `#` H1 matching the title; `## Abstract` first section.
3. Conceptual model with a mermaid diagram where anything spatial is explained.
4. Mermaid is supported; keep node labels short (`<br/>` for line breaks).
5. Code samples must run against the current release — test them.
6. Cross-link with absolute site paths (`/pyne-ts/docs/...`), never relative `../` across tracks.
7. Add the page to `docs.json` `navigation` **and** to `llm.txt` / `llms.txt`.
8. No Mintlify-only syntax beyond `CardGroup`/`Card`/`Note`; the landing renderer supports those and strips everything else.
