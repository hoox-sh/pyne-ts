# Updating the pyne-ts Homebrew formula

Done by a maintainer with write access to `hoox-sh/homebrew-tap` after every
`v*` release of `hoox-sh/pyne-ts`.

1. Download the release assets and `SHA256SUMS` for the new tag `vX.Y.Z`:
   ```bash
   gh release download vX.Y.Z --repo hoox-sh/pyne-ts --pattern 'SHA256SUMS' --pattern 'pyne-ts-*.tar.gz'
   ```
2. Edit `Formula/pyne-ts.rb`:
   - bump `version`,
   - replace the three `sha256` lines (darwin-arm64, linux-x64, linux-arm64)
     with the values from `SHA256SUMS`.
3. Sanity checks (need Homebrew):
   ```bash
   brew audit --strict --new --online Formula/pyne-ts.rb   # if it were in a tap checkout
   brew install --build-from-source ./pyne-ts.rb           # or copy into the tap first
   brew test pyne-ts                                       # runs `pyne-ts info` and checks the version
   brew style ./pyne-ts.rb
   ```
4. Commit and push to `hoox-sh/homebrew-tap`:
   ```bash
   git clone https://github.com/hoox-sh/homebrew-tap.git
   cp Formula/pyne-ts.rb ../homebrew-tap/Formula/pyne-ts.rb
   cd ../homebrew-tap && git add -A && git commit -m "pyne-ts X.Y.Z" && git push
   ```

The sha256 values can also be read straight from the release page — GitHub
shows per-asset digests — but `SHA256SUMS` is authoritative.

If the tarball layout ever changes (top-level directory name), update the
`install` method's `Dir["pyne-ts-*/"]` glob — it assumes one top-level
`pyne-ts-<platform>/` directory per the release workflow.
