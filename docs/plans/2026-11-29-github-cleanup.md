---
status: approved 2026-12-06
created: 2026-11-29
source: GitHub Cleanup plan, Driving Log section (Todoist 6j63F57qH78hQ7Jg)
---

# Driving Log: GitHub Cleanup plan

Goal: make `mikesnowbie/driving-log` safe and worth showing, without breaking sign-in or losing data in the live app.

## Decisions (Mike, 2026-12-06)

1. Allowlist lives in the Firestore `access/` collection.
2. History: rewrite (Option 1), after PR A and PR B merge. No GitHub Support request; the names and addresses are already public, so the leftover PR refs are acceptable.
3. LICENSE: MIT.
4. `CLAUDE.md` and `AGENTS.md` stay local and gitignored.
5. Dependabot alerts and security updates: turned on by Mike.

## What I found

- **Allowlist in code.** Both family addresses are in `firestore.rules` (`isAuthorized`) and `app.js` (`ALLOWED_EMAILS`, line 45).
- **Family first names in code.** `app.js` hardcodes the two parent first names as supervisor labels (lines 165 to 166, 495 to 496). Hygiene item 4 covers this, so I added it to scope. Existing drive records store a first-name id for each parent in `supervisor`.
- **Coordinates near home.** The latitude and longitude placeholders, a point near home, sit in the setup modal (`app.js` lines 209 and 213). The real home location lives only in Firestore (`meta/config`), not in the repo.
- **History (13 commits).** It contains the addresses, the first names, the coordinates, and a local-hostname email as author on 10 commits and as a co-author trailer on the PR #2 squash commit. GitHub also keeps `refs/pull/1/head` (8f5c6a2) and `refs/pull/2/head` (71ef5e4), which hold the old history and cannot be deleted by us.
- **gitleaks.** One finding: the Firebase web API key in `firebase-config.js`. It is a public client identifier by design, so I will allowlist it with a `.gitleaksignore` fingerprint and a note. You should confirm the key has HTTP referrer restrictions in Google Cloud (see "Asks for Mike").
- **Repo settings.** Public. Secret scanning and push protection are already on. Dependabot security updates are off. No description, topics, homepage, or LICENSE.
- **Workflow.** `upload-pages-artifact` publishes the whole checkout (`path: .`), so any committed doc or test file also goes to Pages. The rules deploy writes the service account key to `/tmp` and deletes it after; it works, and keyless auth (Workload Identity Federation) is a possible later improvement, not in scope.
- **Local noise.** `git status` shows 11 files "modified": they are only mode changes (644 to 755) from OneDrive. `.DS_Store` is untracked. `CLAUDE.md` and `AGENTS.md` are untracked and contain the addresses.

## Design: allowlist out of code

Per-email access documents in Firestore that no client can read or write:

```
access/{email}   { supervisorId: "parent1" }   // doc id is the lowercase verified email
```

Rules:

```
function isAuthorized() {
  return request.auth != null &&
    request.auth.token.email_verified == true &&
    exists(/databases/$(database)/documents/access/$(request.auth.token.email));
}
match /access/{email} { allow read, write: if false; }
```

`exists()` in rules is not subject to the rules, so the deny-all on `/access` still lets the check work. Cost is one document read per request, which is negligible at this scale.

Why this instead of a GitHub secret substituted into the rules at deploy time: you can add or remove a person in the Firebase console with no deploy, the repo and CI logs never see the addresses, and it is the pattern the emulator tests can exercise directly. The secret-substitution option still works if you prefer it; it keeps everything in GitHub but every allowlist change needs a deploy.

Supervisor labels move to `meta/config` as an ordered list, `supervisors: [{ id, label }]`, written once by the seed script from a gitignored local file. The ids match what existing drive records already store. The code renders whatever ids and labels the config holds, plus "Other adult". Existing drive records keep their stored ids, so no data migration. Forks with no config get two neutral defaults ("Parent 1", "Parent 2").

Client: remove `ALLOWED_EMAILS`. After sign-in, read `meta/config`; a `permission-denied` error shows the existing "wrong driver's seat" screen. Any other error shows a retry message instead, so a network blip never looks like "you are not allowed."

Seeding: `scripts/seed-access.mjs` (Firebase Admin SDK, run locally with the gitignored service account key). It takes emails and labels as arguments or from a local, gitignored `access.local.json`, so the addresses never enter the repo.

## Safe rollout (no lockout, no data loss)

1. **Back up.** Export `drives` and `meta` to a local JSON file outside the repo with the Admin SDK before touching anything.
2. **Seed** `access/{email}` docs and `meta/config.supervisors`. Nothing reads them yet, so nothing changes for the phones.
3. **Emulator tests** (`npm test`, Firestore emulator via `firebase-tools@14`, `@firebase/rules-unit-testing`): allowed and verified user can read and write drives; unverified email denied; email not in `access` denied; signed out denied; no one can read or write `/access`; invalid drive shape denied; catch-all denied.
4. **Deploy the new rules manually from the Mac, before merge** (needs your yes). The current live client already only lets the two of you in, and the new rules allow exactly the same two people, so the live app keeps working. You then test on both phones against the live app: sign in, start and stop a drive, edit, delete. Rollback is one click in the Firebase console (Rules, history) or `firebase deploy` from `main`.
5. **Test the new client locally** at `http://localhost` (an authorized Firebase Auth domain by default) with your real Google sign-in, plus a non-allowlisted Google account to see the wrong-account screen.
6. **Open PR A** (your yes), you review, you merge. The workflow redeploys the same rules plus the new client. Final check on both phones.

Phones cannot reach the emulator's real Google sign-in, which is why step 4 tests the server half on real phones and step 5 tests the client half on the Mac.

## Branches and PRs

One branch and one PR per Todoist task.

**PR A, `cleanup/allowlist-out-of-code`** (task "Move the family email allowlist out of public code")
- `firestore.rules`: `access/` lookup, deny-all on `/access`.
- `app.js`: drop `ALLOWED_EMAILS`, failed-read gating, config-driven supervisor labels, Dayton placeholders (`39.7589`, `-84.1916`).
- Dev-only emulator hookup: when served from `localhost` with `?emulator`, connect to the Auth and Firestore emulators. Used for tests and for the demo-data screenshot.
- `package.json` (dev only), `tests/firestore.rules.test.mjs`, `scripts/seed-access.mjs`, `scripts/backup.mjs`, `firebase.json` emulator block.
- `deploy.yml`: upload only the site files (copy `index.html`, `app.js`, `sun.js`, `firebase-config.js`, `manifest.json` into `_site/`) so tests, scripts, and docs are not published.
- `.gitignore`: `.DS_Store`, `access.local.json`, `backups/`, `node_modules/`, `.env*`, `*-service-account*.json`.

**PR B, `cleanup/readme`** (task "Add the why, screenshots, and security model to the README")
- Why I built it: two parents logging Ohio's 50 supervised hours (10 at night) from their own phones into one shared total.
- Screenshot from the emulator with invented demo drives only, generic supervisor labels, Dayton as the location. No names, no real drives.
- Security model: Google sign-in, verified-email allowlist in a Firestore collection clients cannot touch, deny-by-default rules with drive shape validation, emulator tests, rules deployed by Actions on merge, the API key note.
- How it was built with AI: the PR #2 pass as the example (an agent audited the whole project, produced 20 numbered findings such as stored XSS through `innerHTML`, non-atomic writes, and a missing `email_verified` check; fixes landed with a second-agent review on top). Kept short and factual.
- How to run it (including the emulator), LICENSE (MIT unless you say otherwise), `.gitleaksignore` with the API key fingerprint.

## History: options for you to decide

Order matters here. A rewrite that runs while `main` still contains the real `firestore.rules` would replace the addresses with placeholders at the tip, and the force push triggers the deploy workflow, which would push rules that lock both of you out. So if you choose to rewrite, it happens **after PR A and PR B merge**, when the tip already has no personal data. I will confirm `git diff <old tip> <new tip>` is empty before any push, so the deploy re-run is a no-op.

**Option 1: Rewrite.** In a fresh clone under the scratchpad (outside OneDrive):
- `git filter-repo --sensitive-data-removal --replace-text <file> --replace-message <file> --mailmap <file>`
- `--replace-text` changes file contents in old commits: addresses to `parent1@example.com` and `parent2@example.com`, first names to `Parent 1` and `Parent 2` (with care for the option values stored in old records), coordinates to Dayton.
- `--replace-message` is needed as well: `--replace-text` does not touch commit messages, and the local-hostname email sits in a `Co-authored-by` trailer.
- `--mailmap` maps the local-hostname email to your noreply address on author and committer.
- Verify with `git log -p | grep` and gitleaks, then force push `main` (your yes), then retire this OneDrive copy and re-clone.

Side effects:
- Every commit SHA changes. Links to old commits break, including the ones in the PR #2 description and commit list.
- PRs #1 to #4 stay, but their pages show the old commits, and `refs/pull/*` still hold the old history. Only GitHub Support can purge those and cached views (their sensitive data removal request). Without that, the old data stays reachable for someone who knows the SHAs.
- The merged PR #2 page still shows its diff, which includes the addresses, until Support purges it.
- Any other clone (none known) would push the old history back if it pushed. This is why the local copy is retired.
- The rewritten dates and authorship otherwise stay intact.

**Option 2: Leave history as is.** The tip is clean after PR A and B. The addresses, first names, and approximate area stay in old commits and PR pages. Cost: zero risk to the app, but hygiene items 2 and 4 fail for full history.

**Option 3: Rewrite plus Support request.** Option 1, then file the GitHub Support request to drop cached views and PR refs. This is the only option that fully removes the data from GitHub.

My recommendation: Option 3. The addresses are your family's, the app proves nothing by keeping them, and with the ordering above the live app is not at risk.

## Hygiene checklist status (before work)

| # | Item | Now | After |
| --- | --- | --- | --- |
| 1 | Secret scan clean | 1 expected finding (web API key) | allowlisted with note |
| 2 | Only noreply emails | fails (local hostname on 10 commits) | passes only with rewrite |
| 3 | No internal hosts or local paths | local hostname in history | passes only with rewrite |
| 4 | No family names or home coordinates | fails in code and history | code fixed in PR A; history needs rewrite |
| 5 | Demo-data screenshots | none | PR B |
| 6 | Actions least privilege, pinned | first-party actions on major tags, scoped permissions | pin actions by SHA in PR A |
| 7 | Secret scanning, push protection, Dependabot | first two on; Dependabot off | you turn on Dependabot |
| 8 | `.gitignore` coverage | key only | PR A |
| 9 | README and LICENSE | setup only, no LICENSE | PR B |
| 10 | About, topics, website | empty | you set, I will draft text |

## Asks for Mike

1. OK this plan, or tell me what to change.
2. Allowlist storage: Firestore `access/` collection (recommended) or GitHub secret substituted at deploy?
3. History: Option 1, 2, or 3.
4. LICENSE: MIT?
5. `CLAUDE.md` and `AGENTS.md`: commit sanitized versions (they show how the project is run with agents) or keep them local and gitignored?
6. Turn on Dependabot alerts and security updates (Settings, Code security). Secret scanning and push protection are already on.
7. In Google Cloud console, check the browser API key is restricted to `mikesnowbie.github.io`, `localhost`, and the Firebase auth domain.
8. Later, separate yeses for: the manual rules deploy (step 4), each PR, the force push.

## Done means

- Emulator tests pass; both phones work on the live app after merge; drive count matches the backup.
- No addresses, family names, or home coordinates in the tip (and in history, if you choose a rewrite); gitleaks clean apart from the documented key.
- README has the why, a demo-data screenshot, the security model, and the AI review example.
- Todoist tasks completed with `🤖 MikeOS:` comments and links; Kick off task completed last.
- Learnings compounded into `docs/solutions/` (for example: rewrite only after the tip is clean when force pushes auto-deploy).
