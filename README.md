# Driving log

A shared log of supervised driving practice for an Ohio learner's permit. Two parents log drives from their own phones into one running total, and every minute is counted as day or night based on actual sunrise and sunset.

**[Try the demo](https://mikesnowbie.github.io/driving-log/)**: the real app with invented data and no sign-in. Log a drive, change things, delete them; it all resets every night.

<img src="docs/images/app-demo.jpg" alt="The app on a phone with demo data: 18 hours logged, 12.7 day and 5.3 night, progress bars toward 50 and 10 hours, and a list of recent drives" width="320">

*Screenshot uses invented demo data from `npm run seed:demo`.*

## Why I built it

Ohio requires 50 hours of supervised driving practice, 10 of them at night, for a learner's permit. Two parents share the supervising, each with our own phone. I wanted one tap to start and stop a drive from either phone, one shared total we both see, and night minutes that follow the real sunset instead of a fixed clock time.

## Features

- Start and stop a live drive, or add a past drive with exact times or just a date and duration
- Recover a drive that was started and never stopped
- Day and night split from computed sunrise and sunset for a home location
- Running totals with progress bars toward 50 hours total and 10 at night
- Supervisor, road conditions, and notes on each drive; every entry editable
- Permit issue and expiration tracking
- CSV export and a printable summary
- Installs to a phone home screen; syncs live between phones

## How it was built

I built this with AI coding agents: Claude Code writing the code, and Codex reviewing pull requests. I set the goals, made the product and security calls, and judged the results by behavior on our phones, by tests, and by reading the diffs. There is no framework and no build step: `index.html`, `app.js`, and `sun.js`, with every Firebase call behind one small module, `backend.js`.

**AI-assisted review, as an example.** After the first version worked, I had an agent audit the whole project. It came back with 20 numbered findings, and [PR #2](https://github.com/mikesnowbie/driving-log/pull/2) fixed all of them. A few that mattered:

- Stored XSS: notes and names were written into the page with `innerHTML` unescaped.
- A drive and the "active drive" record were saved in two separate writes, so a dropped connection could leave both. They now go in one batch.
- The Firestore rules didn't require a verified email.
- Snapshot listeners piled up across sign-in and sign-out.

Codex then reviewed the PR and caught two more issues in the fixes, which were addressed before merge. The same loop ran again when the sign-in allowlist moved out of the code ([PR #3](https://github.com/mikesnowbie/driving-log/pull/3)): an agent review found two bugs in the new supervisor picker, and Codex found a config save that could drop seeded data. Every one has a fix in the history.

## Security model

- **Google sign-in** through Firebase Auth.
- **Verified-email allowlist kept out of the code.** The Firestore rules let a user in only if their email is verified and a document named after it exists in the `access` collection. No client can read or write `access`; it is managed in the Firebase console or with `scripts/seed-access.mjs` from a gitignored file. The app keeps no list of its own: it tries to read the shared settings after sign-in, and a permission-denied answer shows a "wrong account" screen.
- **Deny by default.** Only `drives` and `meta` are reachable, only for allowed users, and drive writes are shape-checked (required fields, minutes within a day). Everything else is denied.
- **Rules are tested.** `npm test` runs the rules against the Firestore emulator: allowed users can read and write, and unverified, unlisted, and signed-out users can't touch anything.
- **Deploys go through GitHub Actions.** Every pull request runs the tests. A merge to `main` runs them again, then deploys the rules and the live app to Firebase with a service account key held in a repository secret. Only files named in `scripts/collect-site.mjs` are ever published. Actions are pinned by commit SHA.
- **The live app is served with security headers**, set in `firebase.json`: a content security policy that names the few hosts the app uses, no framing by other sites, and no caching of stale versions.
- **The demo can't reach the real log.** It is the same app with `backend-demo.js` published in place of `backend.js`, on a separate Firebase project that holds only invented data. The collect script and the tests refuse a demo that contains the live project's config or any value from it.
- **Demo visitors can't spoil it for each other.** Each visitor is signed in anonymously and gets a private copy of the demo log, enforced by `firestore.demo.rules`, which also limit what a document can hold. A nightly job deletes the copies, and the page starts again from the original data.
- **The Firebase web config is public on purpose.** The API key in `firebase-config.js` identifies the project to the client SDK and isn't a secret; access is enforced by the rules. It is allowlisted in `.gitleaks.toml` for that reason.
- **Dependencies are watched.** Dependabot opens grouped monthly updates. Patched versions are forced with npm `overrides` where they fit, and the advisories that remain are explained in [SECURITY.md](SECURITY.md).

## Run your own copy

### 1. Create a Firebase project

1. In the [Firebase console](https://console.firebase.google.com), add a project. Analytics isn't needed.
2. **Build > Firestore Database**: create a database in production mode.
3. **Build > Authentication**: enable the **Google** sign-in provider.
4. Allow your accounts: in **Firestore Database > Data**, create a collection named `access` with one document per person who may use the app. The document ID is that person's Google email in lowercase; the fields don't matter. Or copy the example in `scripts/seed-access.mjs` into a gitignored `access.local.json` and run `npm run seed:access` with a service account key saved as `firebase-service-account.json`. The seed script also sets the supervisor names shown in the app.

### 2. Point the app at your project

In **Project settings > Your apps**, register a web app and copy its config object into `firebase-config.js`. Update the project ID in `.firebaserc`, `.github/workflows/deploy.yml`, and the `frame-src` entry in `firebase.json`.

### 3. Deploy

1. In the Firebase console, open **Hosting** and choose **Get started** to create the project's default site.
2. Create a Firebase service account key that can deploy Firestore rules and Hosting ([roles](docs/hosting-switch.md#the-deploy-account)) and save it as a repository secret named `FIREBASE_SERVICE_ACCOUNT`.
3. Save the Hosting site's name as a repository secret named `HOSTING_SITE`. The default site's name is your project ID. It is a secret only to keep a private app's address out of the public code and logs.
4. Push to `main`. The workflow runs the tests, then deploys the rules and the app to Firebase Hosting.

The app is then at `https://YOUR-SITE.web.app` and `https://YOUR-SITE.firebaseapp.com`. The default site's `firebaseapp.com` address matches the sign-in domain, so Google sign-in also works there on phones that block popups. [docs/hosting-switch.md](docs/hosting-switch.md) covers what other addresses need, and rolling back.

The workflow also publishes GitHub Pages (**Settings > Pages**, Source: **GitHub Actions**). A fork doesn't need that: delete the `build-pages`, `deploy-pages`, and `deploy-demo-rules` jobs and `reset-demo.yml`. To run your own demo, see [docs/demo.md](docs/demo.md).

### 4. Add it to your phones

Open the published URL directly in Safari or Chrome (not from a link inside another app, whose built-in browser can't finish Google sign-in), sign in, and use **Add to Home Screen**.

## Local development

Needs Node 24 or later and Java 21 or later (for the Firebase emulators).

```
npm install
npm test                 # rules and demo tests, in the Firestore emulator
npm run emulators        # Auth and Firestore emulators, in one terminal
npm run seed:demo        # invented demo data, in another
python3 -m http.server 5173
```

Then open `http://localhost:5173/?emulator`. The `?emulator` flag points the app at the local emulators instead of the live project; sign in on the emulator's page as `demo@example.com`.

To try the demo, with `npm run emulators:demo` in one terminal and this in another:

```
npm run site:demo
python3 -m http.server 5174 --directory _site/demo
```

Then open `http://localhost:5174/?emulator`.

## Data model

- `drives/{id}`: one document per drive. `startTime` and `endTime` for timed drives, or `manualDate`, `manualMinutes`, and `manualClass` for duration-only entries, plus `sortTime`, `dayMinutes`, `nightMinutes`, `supervisor`, `supervisorName`, `conditions`, `notes`, and `schemaVersion` so older entries can be migrated in code.
- `meta/config`: home location, permit issue date, and the supervisor list.
- `meta/active`: the drive in progress, or `{ empty: true }`.
- `access/{email}`: the allowlist, readable only by the rules.

## License

[MIT](LICENSE)
