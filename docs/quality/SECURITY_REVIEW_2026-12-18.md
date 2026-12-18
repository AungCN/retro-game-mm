# Security Review — dependencies, CVEs, patches and v0.2 code (2026-12-18)

- Requested by: project owner ("check the security, CVE, patches and updates")
- Performed by: AI coding agent (draft-first mode, DEC-003). This is not an independent review; see the end of this document.
- Branch: `draft/v0.2-games-and-features`
- Status: AWAITING_EVALUATION

## 1. Summary

| Area | Result |
|---|---|
| Known vulnerabilities in our dependencies | **None apply.** `npm audit`: 0. GitHub Advisory Database checked per exact version for every lockfile package: one match, `picomatch@4.0.7` (GHSA-fc5q-39xc-vjpf), which is a **withdrawn** advisory. It is build tooling only, not shipped, and has no newer release |
| Runtime code shipped to users | `react`/`react-dom` 19.3.1 and `scheduler` 0.28.0: latest, no advisories. Optional EmulatorJS 4.2.3 and PCSX ReARMed core 4.2.3: latest, no advisories. Optional Stockfish `stockfish@19.0.2`: latest, no advisories |
| Registry integrity | `npm audit signatures`: 55 packages with verified registry signatures, 27 with verified attestations, none missing or invalid. Every `resolved` URL in the lockfile is `registry.npmjs.org` |
| Dev-tool updates | Applied after a 7-day cooldown (§3); newer releases held back |
| Code review of v0.2 | 2 robustness defects in the engine client and 1 validation gap in the offline-package installer, all fixed with tests (§4) |
| Secrets | No credentials or keys in tracked files or anywhere in git history (pattern scan) |
| Developer machine | **Node updated to 26.15.1** (agent, at the owner's request, 2026-12-18). Chrome, Safari and macOS updates are left to the owner (§5) |
| GitHub repository | Secret scanning and push protection are on. **Dependabot alerts turned on and `main` protected** (agent, at the owner's request, 2026-12-18). No CI (§6) |

## 2. Method

- `npm audit` and `npm audit signatures`.
- GitHub Advisory Database queried through the REST API (`GET /advisories?ecosystem=npm&affects=<name>@<version>`) for every package in `package-lock.json`, transitive and platform-specific ones included (100 entries after the update). The query was first validated against versions with known CVEs (`vite@6.2.2` returned 18, `ajv@6.10.0` 2, `playwright@1.55.0` 1).
- Vite's repository advisories were reviewed for the 8.x line. The 2026 issues all have fixes at or below 8.3.7: CVE-2026-140097 (critical, RCE via `__vite-browser-external`), CVE-2026-112945/-112946/-112947 (dev-server file exposure). We were already on 8.3.8, so we were not affected.
- Latest versions checked on the npm registry, with GitHub releases for Node.js and Stockfish, the Chrome version-history API, and `softwareupdate --list`.
- Manual review of the v0.2 diff (engine worker client, service worker, offline packages, data pipeline, new UI), plus a scan for `innerHTML`, `eval`, `new Function`, `document.write` and wildcard `postMessage`. None were found.

## 3. Dependency updates applied (dev tooling only; no runtime change)

Policy used: take the newest release in the same major version that has been public for **at least 7 days**. Freshly published versions are where hijacked npm releases have historically appeared. Every target and every changed transitive package was re-checked against the advisory database: 0 advisories.

| Package | From | To | Notes |
|---|---|---|---|
| vite | 8.3.8 | 8.4.2 | Bug fixes. Adds `server.fs.strict: 'extended'`, which is now enabled (§4). 8.4.3 and 8.4.4 are held (published 2026-12-14/15) |
| vitest | 5.1.1 | 5.1.2 | Patch |
| @playwright/test | 1.65.1 | 1.66.0 | 1.66.1 is held (published 2026-12-17) |
| @types/node | 26.6.6 | 26.6.12 | Types only |
| @types/react | 19.3.0 | 19.3.3 | Types only; 19.3.4 is held (2026-12-14) |
| typescript | 7.0.2 | 7.0.2 | Unchanged: every 7.1.x release is less than 7 days old |
| magic-string (transitive, via vitest) | 1.4.5 | 1.4.5 | `overrides` pin. 1.5.1 was published 2026-12-17; drop the override after 2026-12-24 |

A new transitive entry, `napi-windows-process-start-time@0.1.0`, comes from vite. It is optional and Windows-only (not installed on macOS), MIT-licensed, and maintained by a Vite core team member.

Also added:
- `.npmrc` with `ignore-scripts=true` and `save-exact=true`. Every install so far already used `--ignore-scripts`; now it is the default. Explicit `npm run …` scripts still run.
- `"engines": { "node": ">=26.15.1" }` in `package.json`, the first Node 26 release with all 2026 security fixes. npm warns on older versions.

Revisit the held versions after **2026-12-25**.

## 4. Code findings (v0.2) and fixes

| # | Finding | Impact | Fix | Evidence |
|---|---|---|---|---|
| F1 | Stockfish client had no worker `onerror` handler | If the engine failed to load (missing file, CSP, MIME) or crashed, the game waited for the 20 s handshake time-out before falling back | `onerror` now fails every pending wait at once and tears the worker down. The next request starts a fresh worker | Unit: `tests/unit/stockfish-client.test.ts` ("fails fast … then can start again") |
| F2 | Engine searches could overlap: a hint search still running when the computer's turn started | Both callers could take the same `bestmove`. The legality check rejected it, so there was no wrong move, but it needlessly destroyed the engine. Sending `ucinewgame` mid-search could also hard-lock older builds (see the upstream 19.0.2 change log) | Searches are queued and run one at a time | Unit: "runs overlapping requests one at a time" |
| F3 | Offline-package manifest URLs were checked with `startsWith(prefix)` and "no `..`" | Browsers treat `%2e%2e` as `..`, so `/engines/%2e%2e/sw.js` passed the check yet resolved outside the package. Exploiting it needs control of the same-origin manifest (already origin compromise), so this is defence in depth | `isPackageUrl`: rejects encoded dots, slashes and backslashes, queries and fragments; normalises with `URL`; requires the same origin, an unchanged path, and the package prefix; length cap | Unit: 13 traversal and encoding variants rejected |
| F4 | `scripts/fetch-engines.mjs` left an empty temp folder on its new "already verified" path | Hygiene only | Folder removed before exit. The script now skips the 161 MB download when the pinned files are present and match, and still rewrites `NOTICE.txt` | Manual run |

Dev server: it binds to localhost only (during the probe it listened on `[::1]` and nothing else). `server.fs.strict: 'extended'` is on. Probes returned 403 for `/@fs/etc/passwd` and `/@fs/<home>/.zshrc`.

GPL source offer (DEC-005): `NOTICE.txt`, the Chess page and the About page link the exact port commit and upstream tag, and a unit test keeps them in step.

## 5. Developer-machine patches

These do not ship to users, but the dev server, build scripts and tests run on them.

| Component | Installed | Current | Notes |
|---|---|---|---|
| Node.js (Homebrew) | 26.6.0 → **26.15.1** ✅ | 26.15.1 LTS (2026-12-17) | **Done 2026-12-18** with `brew upgrade node`, together with 19 Homebrew libraries it depends on (including OpenSSL 4.1.1, ca-certificates 2026-12-03, libuv, c-ares, nghttp2) plus abseil, which is new. npm is now 11.21.3 (no advisories). `brew missing` is clean. Before the upgrade, the install had missed security releases 26.12.1, 26.13.1 and 26.15.0 (about 40 CVE IDs) |
| Google Chrome | 159.0.8154.112 | **160.0.8195.45** | Owner will update (relaunch Chrome). Automated tests ran on 159.0.8154.112 |
| macOS Tahoe | 26.6 | **26.7.4** (recommended; restart) | Owner will update. `softwareupdate` also offers macOS 27.3, a major upgrade, which is optional |
| Safari | 26.6 | **27.3** | Owner will update. Safari is a Tier 2 target and has not been tested yet |

After the Node upgrade, everything was re-run on Node 26.15.1:
- manifests and typecheck pass;
- unit tests: 140/140;
- end-to-end, first full run: the Comet Courier test failed once. The error text was lost: the console output was trimmed and the next run overwrote the report;
- the same test then passed 15 of 15 times alone, and three more full runs each gave 15 passed and 1 skipped.

The failure is recorded as an unexplained one-off. Playwright now keeps a trace for any failing test (`trace: 'retain-on-failure'`), so a recurrence leaves evidence.

## 6. GitHub repository settings

| Setting | State | Recommendation |
|---|---|---|
| Secret scanning, push protection | Enabled | Keep |
| Dependabot alerts | **Enabled 2026-12-18** (agent, at the owner's request) | Alerts only. Automatic security-update PRs stay off, so updates still pass the cooldown review. Dependabot scans the default branch, which has no lockfile until PR #4 is merged; coverage starts then. 0 open alerts |
| Branch protection on `main` | **Enabled 2026-12-18** (agent, at the owner's request) | Pull request required with **0 approvals** (a solo owner cannot approve their own PRs), force-push and deletion blocked, and **applies to admins**. The agent's `gh` session uses the owner's admin login, so without that setting the rule would not stop it. PRs #4 and #5 still show as mergeable and clean. To push directly to `main` in an emergency, turn off "Do not allow bypassing the above settings" in Settings → Branches, then turn it back on |
| CI | None (`.github/` absent) | Optional: a workflow running `typecheck`, unit tests and `npm audit` on pull requests. Not added, because it would start running on GitHub as soon as it is pushed |
| HSTS | Not set by the app | Set it on the chosen static host (most HTTPS hosts do). It only matters once a production host is picked |

## 7. Limits of this review

- One agent on one machine (macOS 26.6, Chrome 159). Safari and Firefox were not tested.
- No dedicated SAST or fuzzing tools were run (for example CodeQL, Semgrep, or a fuzzer for the zip and cue parsers).
- The CVE IDs in the Node.js security releases were not triaged one by one; the fix is to update.
- An independent review is still required before any public release (`THREAT_MODEL.md` §5).
