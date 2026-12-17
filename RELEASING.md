# Releasing Buffy

The release runs in two stages, because the second one depends on the first.
Pushing the tag is what publishes the installers; only after that do their
checksums exist, and only then can the Homebrew cask point at them. Nothing
downstream of the tag can be filled in beforehand.

Everything below assumes you release from `main`, from the repository root, with
a clean tree and a fresh `git fetch`.

## Checklist

- [ ] version chosen, `package.json` and `package-lock.json` bumped
- [ ] `CHANGELOG.md` entry written
- [ ] `README.md` status line, "through" line, and installer block updated
- [ ] `docs/index.html` download links, version label, cache-busters updated
- [ ] `npm test`, `npm run test:shots`, `node scripts/check-cask.js`
- [ ] bump committed, annotated `vX.Y.Z` tag created, `main` and tag pushed
- [ ] release workflow published four installers and `latest*.yml`
- [ ] `node scripts/bump-cask.js X.Y.Z` run, `node scripts/check-cask.js` clean
- [ ] cask committed and pushed, `Cask install` workflow green
- [ ] site deployed, `latest*.yml` and the live download button both name `X.Y.Z`

## Files that carry the version

| File | What changes |
| --- | --- |
| `package.json`, `package-lock.json` | `version`, together, via `npm version` |
| `CHANGELOG.md` | a new `## X.Y.Z` section at the top |
| `README.md` | status line, "through X.Y.Z", and the installer block |
| `docs/index.html` | download links, version label, checksum line, cache-busters |
| `Casks/buffy.rb` | `version` and two `sha256` values, only through `bump-cask` |

`docs/superpowers/**` holds historical plans and specs. Leave their versions
alone.

## 1. Pick the version

Buffy is on plain semver and has no prerelease channel.

- **Minor** for anything a user can see: art, copy, a new setting, changed
  behaviour. The plush character redraw was `3.4.0`.
- **Patch** for a fix that does not add anything: the broken compact toolbar,
  the link that pointed backwards.
- **Major** only for a break in the stored format or the CLI surface, as `3.0.0`
  was for `companion` replacing `pet`.

## 2. Bump both manifests

```bash
npm version X.Y.Z --no-git-tag-version
```

That rewrites the version in `package.json` and in both places in
`package-lock.json` (the top-level `version` and `packages[""].version`), and
creates no commit and no tag. It does not care whether the tree is dirty, so it
can run before or after the documentation edits, but run it before the commit so
the three fields land in the same one.

Do not use `npm version` without `--no-git-tag-version`: it tags the bump commit
before the changelog, README, and site commits exist, and the release workflow
checks out exactly the tagged tree.

## 3. Write the changelog entry

Add `## X.Y.Z` immediately below the intro of `CHANGELOG.md`, newest first, and
match the existing shape: each bullet opens with a bold sentence naming the user
visible change, then explains what was wrong before. Write it for someone
deciding whether to update, not for someone reading the diff.

## 4. Point the README at the release

This is the step that has been missed before. All of these are in `README.md`:

- **Status** (near the top): `Buffy is at **vX.Y.Z**.`
- The sentence ending the feature list: `Every release from 2.0.1 through X.Y.Z
  is written up in [CHANGELOG.md](CHANGELOG.md).`
- **Install and run → Direct installers**: `Buffy **X.Y.Z** ships for Windows,
  macOS, and Linux:` and **all four bullets** under it. Each bullet carries two
  URLs, the installer and its `.sha256`, so that is eight links to update:

  ```
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-win-x64.exe
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-win-x64.exe.sha256
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-mac-arm64.dmg
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-mac-arm64.dmg.sha256
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-mac-x64.dmg
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-mac-x64.dmg.sha256
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-linux-x86_64.AppImage
  .../releases/download/vX.Y.Z/Buffy-X.Y.Z-linux-x86_64.AppImage.sha256
  ```

The Windows bullet comes first and the architecture names are exact: `win-x64`,
`mac-arm64`, `mac-x64`, `linux-x86_64`. A wrong slug is a 404 for the reader and
is not caught by any workflow.

## 5. Point the site at the release

`docs/index.html` reads the version in more places than the download button:

- **Hero** (around line 45): the `button-primary` `href`, and the
  `<small>vX.Y.Z · macOS &amp; Linux too</small>` beside it.
- **Install section** (around line 256): the `button-light` `href`, the three
  `download-links` (macOS Apple silicon, macOS Intel, Linux AppImage), and the
  checksums summary, which says `on the vX.Y.Z release page`.

Cache-busters: the `?v=` query strings on `shots/*.png`, `companions/*.svg`, the
stylesheet, and `og:image` exist so returning visitors pick up replaced files.
Bump the ones whose file changed (a single `?v=X.Y.Z-<tag>` across each group is
enough); leave them alone when no asset changed. They are not a second place to
record the release version.

Pushing `docs/**` runs **Deploy site to GitHub Pages**; the release commit does
that for you, so the site goes live in the same push as the tag.

## 6. Check nothing was left behind

Search `README.md` and `docs/index.html` for the **previous** version with a
literal match. It catches both forms, because the tag and the asset name both
carry it:

```bash
old=3.3.5   # the version you are replacing
old_re="${old//./\\.}"
git grep -nE "${old_re}|Buffy-${old_re}" README.md docs/index.html || echo "no leftovers"
```

A hit is a leftover unless it is a deliberate historical mention, like the
`2.0.1 through …` line. The README installer bullets and the hero button are
the ones that have gone stale before, so look at them first, then follow each
of the eight README URLs and the four site links once more by eye.

`Casks/buffy.rb` still shows the previous version at this point and that is
correct; step 9 moves it.

## 7. Run the checks

```bash
npm test                 # unit and integration suite
npm run test:shots       # renders the overlay and compares golden PNGs
node scripts/check-cask.js
```

`test:shots` needs a display; on a headless Linux box run it under
`xvfb-run --auto-servernum` as CI does. The shot fixtures pin their own device
scale factor, so a different display does not change the output.

`check-cask` compares the cask to `package.json` and tolerates the cask being
behind **only while the new release's `.sha256` is missing**. Before the tag is
published it prints `VERSION_LAG` and exits 0. That is expected here. The same
output after the release has assets means the cask is stale and step 9 did not
run.

## 8. Cut the tag

```bash
git add -A
git commit -m "Cut X.Y.Z, and point every download link at it."
git tag -a vX.Y.Z -m "Buffy X.Y.Z"
git push origin main
git push origin vX.Y.Z
```

- The tag is **annotated** and is exactly `v` plus `package.json`'s version. The
  workflow's first job fails the release otherwise, before anything is built.
- Pushing the tag runs **Build and publish release installers**. That workflow
  is the only thing that creates the GitHub release: it builds Windows, macOS
  (x64 + arm64), and Linux, smoke-tests each packaged app, requires exactly four
  installers, writes a `.sha256` next to each, and uploads them with the
  `latest*.yml` update metadata.
- Nothing is published from a local build. The `dist:*` scripts all pass
  `--publish never`, and `dist/` is gitignored.

## 9. Wait for the assets, then bump the cask

Assets are normally up about three minutes after the tag; the build job's
timeout is 30 minutes. Confirm the release is published (not a draft) with four
installers and their checksums, then confirm the update metadata agrees:

```bash
for f in latest.yml latest-mac.yml latest-linux.yml; do
  printf '%s: ' "$f"
  curl -fsSL "https://github.com/slayyyyer/buffy/releases/download/vX.Y.Z/$f" | grep -m1 '^version:'
done
```

Expect `version: X.Y.Z` three times. `-L` matters: release asset URLs redirect,
and `-f` without it returns an empty body. The auto-updater reads these files, so
a release whose metadata still names the previous version is a broken update
path, not a cosmetic bug.

Then, and only then:

```bash
node scripts/bump-cask.js X.Y.Z
node scripts/check-cask.js
```

`bump-cask` downloads the published `Buffy-X.Y.Z-mac-arm64.dmg.sha256` and
`Buffy-X.Y.Z-mac-x64.dmg.sha256`, and rewrites only the cask's `version` and the
two hashes. Never paste a hash by hand: the `.sha256` files are produced by the
release workflow from the bytes it uploaded, so reading them is what keeps the
cask from disagreeing with GitHub. A 404 here means the assets are not published
yet; wait for the workflow rather than editing the cask.

`check-cask` should now print `cask: 1 cask matches X.Y.Z`.

## 10. Push the cask and watch the install

```bash
git add Casks/buffy.rb
git commit -m "Point the cask at X.Y.Z."
git push origin main
```

That push runs **Cask install** (it triggers on `Casks/**`). It installs the
checked-out cask into a temporary tap, then checks three things that no other
workflow can: the installed `CFBundleShortVersionString` equals
`package.json`'s version, and the dmg's re-derived sha256 matches both the cask's
value for that architecture and the published `.sha256`. Green here is the
end-to-end proof that the tap serves this release.

A red run while the tag is still building is the expected mid-release window: the
cask is being bumped before the dmg for that version exists. Once the assets are
up, re-run the workflow; a red run after that is a real mismatch.

## 11. Confirm the release is live

- The **Deploy site to GitHub Pages** run for the release commit succeeded, and
  the live button at https://slayyyyer.github.io/buffy/ downloads `X.Y.Z`.
- All three `latest*.yml` files name `X.Y.Z` (step 9).
- The cask install run is green (step 10).
- The tree is clean and `main` matches `origin/main`.

## If something goes wrong

- **Verify job fails with a tag mismatch.** The tag and `package.json` disagree.
  Delete the tag (`git push origin :vX.Y.Z`), fix, and re-create it.
- **`Expected 4 installers, found N`.** One matrix leg failed to build, so the
  publish job refused to ship a partial release. Rerun the failed job; do not
  upload installers or create the release by hand.
- **Signing secrets missing.** Builds are unsigned on purpose and the warnings
  are expected; this is not a release failure. See **Release signing** in the
  README for the secrets that change it.
- **Never move a published tag.** The `latest*.yml` metadata and the cask's
  hashes both name a tag that must keep resolving to the same bytes. Once assets
  are published, a mistake is fixed by shipping the next patch version, not by
  re-tagging.
