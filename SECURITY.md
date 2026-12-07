# Security

## Reporting a vulnerability

Please report it privately with **Report a vulnerability** on this repository's Security tab, not in a public issue.

The security model, from sign-in to rules deploys, is described in the [README](README.md#security-model).

## Dependencies

Dependabot watches GitHub Actions and the npm dev tooling and opens grouped updates monthly. The npm packages are development tools only (rules tests, emulators, scripts, and the rules deploy). The app loads the Firebase web SDK from Google's CDN, so none of them are served to users.

Where a patched version fits under the package that pulls it in, `package.json` forces it with `overrides`:

| Package | Pulled in by | Override |
| --- | --- | --- |
| `@grpc/grpc-js` | Firebase web SDK (Node build used by the tests) | `^1.14.7` |
| `glob` | firebase-tools and the Google Cloud libraries it uses | `^14.0.6` |
| `re2` | firebase-tools (superstatic, optional) | `^1.26.1` |
| `uuid` | firebase-tools (gaxios 6) | `^11.1.1` |

Known advisories left open, and why:

| Package | Pulled in by | Why not forced | Exposure here |
| --- | --- | --- | --- |
| `tar` 7 (fixed in 8) | firebase-tools, node-gyp | Version 8 is a new API; forcing it would break both callers. | The advisories need a malicious archive to be extracted. firebase-tools uses `tar` only to create App Hosting deploy archives, which this project does not use. node-gyp unpacks Node headers from nodejs.org only when `re2` has to build from source, and the deploy job installs with `--ignore-scripts`. |
| `@opentelemetry/core` 1 (fixed in 2.8) | firebase-tools, through `@google-cloud/pubsub` 5 | The fix needs Pub/Sub 6, a major version above what firebase-tools allows. | Only the Pub/Sub emulator loads it, and this project runs only the Auth and Firestore emulators. |

These are revisited with each Dependabot update and removed once firebase-tools moves to the fixed versions.
