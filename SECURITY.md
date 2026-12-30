# Security

## Reporting a vulnerability

Please report it privately with **Report a vulnerability** on this repository's Security tab, not in a public issue.

The security model, from sign-in to rules deploys, is described in the [README](README.md#privacy-and-security).

## Dependencies

Dependabot watches GitHub Actions and the npm dev tooling and opens grouped updates monthly. The npm packages are development tools only (rules tests, emulators, scripts, and the rules deploy). The app loads the Firebase web SDK from Google's CDN, so none of them are served to users.

Where a patched version fits under the package that pulls it in, `package.json` forces it with `overrides`:

| Package | Pulled in by | Override |
| --- | --- | --- |
| `@grpc/grpc-js` | Firebase web SDK (Node build used by the tests) | `^1.14.7` |
| `glob` | firebase-tools and the packages it uses | `^14.0.6` |

No known advisories are left open. If one can't be fixed yet, it is listed here with the reason and what it could affect.

Overrides are revisited with each Dependabot update and removed once they are no longer needed.
