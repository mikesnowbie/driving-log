---
title: Firebase local tooling gotchas (emulators, CLI auth, sign-in testing)
date: 2026-12-08
tags: [firebase, emulators, firebase-cli, testing]
---

# Firebase local tooling gotchas

## Emulators crash with ETIMEDOUT in a cloud-synced folder

Running the emulators from a folder synced by OneDrive failed with `ETIMEDOUT` while writing logs. The sync client holds the files. Run them from a folder outside sync, with a copy of `firebase.json` and `firestore.rules`.

## The emulator project ID is a namespace

`npm test` starts the emulators as `demo-driving-log`, but the app in `?emulator` mode uses its real project ID from `firebase-config.js`. Each project ID gets its own data in the emulator, so `scripts/seed-demo.mjs` seeds under the app's project ID. Seed data under any other ID is there, but the app never sees it.

## A stale CLI login wins over the service account

`firebase deploy` with `GOOGLE_APPLICATION_CREDENTIALS` set still failed, because an expired `firebase login` session took priority. Point `XDG_CONFIG_HOME` at an empty folder for that command so the CLI finds no stored login and uses the service account. CI has no stored login, so it never hits this.

## Testing sign-in where popups are blocked

In an embedded browser that blocks popups, the app falls back to `signInWithRedirect`, and the redirect result can be lost on return. That happened on both SDK 10 and SDK 13, so it was the environment, not an upgrade regression. Against the Auth emulator, sign in from page JavaScript with `signInWithCredential(getAuth(), GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true })))`, importing the same SDK URL the app uses so it shares the app instance. Real phones still need a real test after deploy.

## Version floors seen in the 2026 upgrades

- `@firebase/rules-unit-testing` 6 needs Node 24.12 or later.
- `firebase-admin` 14 needs Node 22 or later and drops the old namespaced API (modular imports keep working).
- `firebase-tools` 15 needs Java 21 for the emulators.
- The Firebase JS SDK 12 and later targets ES2020, Safari 14 and later.
