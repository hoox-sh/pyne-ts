# AUR `pyne-ts-bin` (DRAFT — not published)

Draft for an Arch User Repository package `pyne-ts-bin`. **The AUR package
does not exist yet; nothing here has been pushed.** Publishing requires the
owner's AUR account and SSH key — see "Publishing" below.

## What the package does

Installs the prebuilt Linux binary from the GitHub Release (`linux-x64` /
`linux-arm64`) instead of compiling from source. `provides`/`conflicts`
`pyne-ts` so a future `pyne-ts` (from source) package can take over.

## Publishing (owner action)

1. Register/login at https://aur.archlinux.org and add an SSH public key
   (Profile → SSH Public Key). The `aur` user authenticates by key only.
2. `git clone ssh://aur@aur.archlinux.org/pyne-ts-bin.git`
3. Copy in `PKGBUILD` and `.SRCINFO` (regenerate `.SRCINFO` with
   `makepkg --printsrcinfo > .SRCINFO` — they must stay in sync).
4. Fill in the two `TODO_SHA256_*` placeholders from the release's
   `SHA256SUMS` (or run `updpkgsums` with the release downloaded).
5. `git commit -am 'pyne-ts-bin 0.11.1' && git push`

## Verifying locally before publish

```bash
updpkgsums          # fills sha256sums_* from the URLs
makepkg --printsrcinfo > .SRCINFO
namcap PKGBUILD     # if namcap is installed
makepkg -si         # build + install (internet needed for the release tarball)
```

Note: `makepkg -si` needs network access to github.com for the release asset.

## Release flow after each tag

1. Bump `pkgver`, reset `pkgrel` to 1.
2. `updpkgsums` (or paste from `SHA256SUMS`).
3. `makepkg --printsrcinfo > .SRCINFO`.
4. Commit + push to the AUR repo.

## Caveats

- Binaries are **not** code-signed; this is a prebuilt-binary (`-bin`)
  package, which is normal for AUR, but users should know.
- AGPL-3.0-or-later; `LICENSE`, `NOTICE`, `SOURCE.txt` install to
  `/usr/share/licenses/pyne-ts-bin/` (AGPL §6 corresponding source:
  the git tag the release was built from).
- No `.SRCINFO` regeneration tooling is wired into CI on purpose — pushing to
  the AUR is an owner action.
