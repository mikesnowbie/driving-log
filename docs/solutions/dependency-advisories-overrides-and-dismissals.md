---
title: Clearing dependency advisories in dev tooling
date: 2026-12-08
tags: [npm, dependabot, security, supply-chain]
---

# Clearing dependency advisories in dev tooling

## Situation

All 27 open Dependabot alerts were in dev tooling (`firebase-tools`, `firebase-admin` and their dependencies), not in the shipped site, which loads the Firebase SDK from Google's CDN.

## What worked

- **Read `npm audit fix` suggestions before taking them.** Several "fixes" were downgrades of `firebase-tools` to old majors.
- **Force patched transitive versions with npm `overrides`** when the patched version is API compatible with what the parent expects: `@grpc/grpc-js`, `glob`, `re2`, `uuid`. Run the tests after each one. After this change, GitHub marked 9 alerts fixed; the other 18 were the `tar` case below.
- **Don't override across a breaking API change.** `tar` 8 rewrote its API (promises, no streams), and `firebase-tools` 15 calls `tar` 7. Forcing 8 would break the code paths that use it. Instead, record why the risk is acceptable: here `tar` only creates archives for App Hosting deploys, which this project doesn't use. `firebase-tools` 16 moved to `tar` 8 itself, which cleared the alerts.
- **Dismiss with a reason and a link.** The alert API takes `state=dismissed`, `dismissed_reason=tolerable_risk` and a `dismissed_comment`. The comment is capped at 280 characters, and a longer one fails the request. Link to the explanation instead of pasting it.
- **Revisit with each grouped Dependabot update**, since an upstream bump can make an override or a dismissal unnecessary. Test removing one with the real lock file and `npm audit`: with `firebase-tools` 16, `re2` and `uuid` could go, but dropping `@grpc/grpc-js` brought back a vulnerable version.
