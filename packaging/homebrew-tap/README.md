# homebrew-tap (DRAFT — not created or published)

Draft layout for the planned `hoox-sh/homebrew-tap` Homebrew tap. **This
directory is a draft: the tap repository does not exist yet, and nothing
here has been pushed anywhere.** A human with owner rights must create the
repository and push it (see `../README.md` in the parent `packaging/` tree).

## Planned usage (after publication)

```bash
brew tap hoox-sh/tap
brew trust hoox-sh/tap        # Homebrew 4.x tap-trust, first time only
brew install pyne-ts
```

`pyne-ts` ships as a prebuilt single-file binary (bun-compile) from the
matching GitHub Release. Supported: macOS Apple Silicon, Linux x86_64,
Linux arm64. There is no darwin-x64 build — Intel Mac users should use
`bun add -g @hoox-sh/pyne-ts` or `npm install -g @hoox-sh/pyne-ts` (the CLI
needs Bun on `PATH`).

## Provenance & license

- Binary builds are produced by `.github/workflows/release.yml` on the
  `v*` tag; every asset (tarballs, `.deb`, `.rpm`) is covered by a Sigstore
  build-provenance attestation (`gh attestation verify <file> --repo hoox-sh/pyne-ts`)
  and listed in the release's `SHA256SUMS`.
- macOS binaries are **not code-signed or notarized** (no paid Apple
  certificate yet). Expect a Gatekeeper prompt on first run.
- License: AGPL-3.0-or-later. The tap formula installs `LICENSE`, `NOTICE`
  and `SOURCE.txt` into `share/pyne-ts/` (AGPL §6 corresponding source:
  the git tag named in `SOURCE.txt`).

## Updating

See [UPDATING.md](./UPDATING.md).
