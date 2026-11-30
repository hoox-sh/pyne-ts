# Packaging drafts (not published)

Everything under `packaging/` except `nfpm.yaml` is a **draft**. No tap,
bucket, AUR package, repository, or any other external resource exists yet;
creating any of them is an owner action (see below). `nfpm.yaml` is different:
it is wired into `.github/workflows/release.yml` and builds the `.deb`/`.rpm`
release assets from the same staged layout as the tarballs.

| Path            | What                                                           | Status                                                    |
| --------------- | -------------------------------------------------------------- | --------------------------------------------------------- |
| `nfpm.yaml`     | nfpm config (deb/rpm) used by `release.yml`                    | wired, tested locally (deb + rpm build & install cleanly) |
| `homebrew-tap/` | Homebrew tap layout: `Formula/pyne-ts.rb`, README, UPDATING.md | draft — tap repo not created                              |
| `scoop-bucket/` | Scoop bucket layout: `bucket/pyne-ts.json`, README             | draft — bucket repo not created                           |
| `aur/`          | AUR `pyne-ts-bin`: `PKGBUILD`, `.SRCINFO`, maintainer notes    | draft — never published to AUR                            |

## Owner decisions needed before anything here goes live

1. **Homebrew tap**: create `hoox-sh/homebrew-tap` (public), copy
   `homebrew-tap/` in, fill the three `TODO_SHA256_*` from the release's
   `SHA256SUMS`, push. Requires a pushed `v*` tag first so the URLs exist.
2. **Scoop bucket**: create `hoox-sh/scoop-bucket`, copy `scoop-bucket/`,
   fill `hash` from `SHA256SUMS`, push. Same precondition.
3. **AUR**: owner AUR account + SSH key; publish per `aur/README.md`.
4. **First `v*` tag**: creates the GitHub Release + npm publish + ghcr.io push +
   all assets the formulas reference. Everything downstream waits on this.

## apt repository — recommendation (2026-11-30)

**Skip hosting an apt repository for now; ship the `.deb` as a release asset
(done via nfpm) and point users at `dpkg -i`.** Hosting (e.g. GitHub Pages +
reprepro) means: a signing keypair to generate, store, rotate and protect;
repository metadata to regenerate and re-sign on every release; a second
publish credential in CI; and an always-on Pages site that can silently go
stale. It also does nothing for non-Debian users (Fedora needs the rpm path,
others want the tarball). The deb-as-release-asset already covers the actual
ask (`dpkg -i pyne-ts_<v>_amd64.deb`) with zero new infrastructure, and the
SHA256SUMS + provenance attestation cover integrity. Revisit only if users
ask for `apt install pyne-ts` specifically — at that point reprepro-on-Pages
is the cheapest option and this paragraph is the starting point.
