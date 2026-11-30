# scoop-bucket (DRAFT — not created or published)

Draft layout for the planned `hoox-sh/scoop-bucket` Scoop bucket. **This
directory is a draft: the bucket repository does not exist yet, and nothing
here has been pushed anywhere.** A human with owner rights must create the
repository and push it (see `../README.md`).

## Planned usage (after publication)

```powershell
scoop bucket add hoox-sh https://github.com/hoox-sh/scoop-bucket
scoop install pyne-ts
```

Only `windows-x64` is published. The manifest uses `checkver: github` plus an
`autoupdate` block that reads the per-release `SHA256SUMS` asset, so once the
bucket exists, `autoupdate` can bump the manifest automatically after each
tag (run via `scoop bucket` CI or by hand — see below).

## Keeping the manifest current

After each `v*` release of `hoox-sh/pyne-ts`:

1. Get the new version and the sha256 of `pyne-ts-windows-x64.zip` from the
   release's `SHA256SUMS`.
2. Update `bucket/pyne-ts.json`: `version`, `url`, `hash` (or run
   `scoop checkver pyne-ts` / `scoop update --check` in the bucket checkout).
3. Validate: `scoop install ./bucket/pyne-ts.json` on a Windows machine and
   `scoop info pyne-ts`.
4. Commit and push to `hoox-sh/scoop-bucket`.

## Notes

- The binary is unsigned; SmartScreen will warn on first run (documented in
  the manifest `notes`).
- AGPL-3.0-or-later; the archive bundles `LICENSE`, `NOTICE`, `SOURCE.txt`.
- Provenance: every release asset has a Sigstore build-provenance attestation
  (`gh attestation verify <file> --repo hoox-sh/pyne-ts`).
