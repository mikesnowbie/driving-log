# Moving the live app to Firebase Hosting

The live app moves from GitHub Pages to Firebase Hosting, in the Firebase project it already uses. GitHub Pages then becomes a public demo with invented data, in a Firebase project of its own ([demo.md](demo.md)). Both copies of the live app share one database, so they can run side by side during the move.

**The order matters.** GitHub Pages keeps serving the live app until the new address is confirmed on every phone. That takes two merges. The first adds Firebase Hosting and leaves Pages alone (`PAGES_SITE: live`). The second changes `PAGES_SITE` to `demo` and turns on the demo's nightly reset.

## Which address

A Hosting site named `NAME` answers at both `NAME.web.app` and `NAME.firebaseapp.com`. The project's default site is named after the project ID. What each address needs before Google sign-in works:

| Address | API key website list | Auth authorized domain | Redirect sign-in (used when popups are blocked) |
| --- | --- | --- | --- |
| `PROJECT.firebaseapp.com` (default site) | Already allowed | Already allowed | Works, same address as `authDomain` |
| `PROJECT.web.app` (default site) | **Must be added** | Already allowed | Needs the optional step below |
| `NAME.web.app` (another site, the choice here) | **Must be added** | **Must be added** | Needs the optional step below |

Optional step for a `web.app` address: set `authDomain` in `firebase-config.js` to that address, allow it in `frame-src` in `firebase.json`, and add `https://ADDRESS/__/auth/handler` to the OAuth client's redirect URIs in Google Cloud. Without it, popup sign-in is expected to work as it does on GitHub Pages, but Safari and Chrome block the redirect fallback. See [Google's guidance](https://firebase.google.com/docs/auth/web/redirect-best-practices). Don't change `authDomain` before the redirect URI is in place, or sign-in stops working everywhere.

## Before the first merge

`NAME` is the site chosen for the private app. It is kept out of this public repository on purpose.

1. Create the Hosting site: `npx firebase hosting:sites:create NAME --project PROJECT`, or in the Firebase console **Hosting > Add another site**.
2. Save the name as a repository secret: `gh secret set HOSTING_SITE`. The deploy stops with a message if it is missing.
3. Allow the address on the API key:
   1. Open [Google Cloud console > APIs & Services > Credentials](https://console.cloud.google.com/apis/credentials) and pick the live project at the top.
   2. Under **API Keys**, open the browser key.
   3. Under **Application restrictions**, **Websites** is already chosen. Choose **Add** and enter `https://NAME.web.app/*`.
   4. Keep every entry already in the list, and leave **API restrictions** alone.
   5. Choose **Save**. It can take up to five minutes to apply.
4. Allow the address for sign-in: Firebase console, **Authentication > Settings > Authorized domains > Add domain**, and enter `NAME.web.app` (no `https://`).
5. Check the deploy account, below.

### The deploy account

The service account behind the `FIREBASE_SERVICE_ACCOUNT` secret needs, in Google Cloud **IAM**:

- Firebase Hosting Admin (`roles/firebasehosting.admin`)
- API Keys Viewer (`roles/serviceusage.apiKeysViewer`)
- Service Usage Consumer (`roles/serviceusage.serviceUsageConsumer`)
- whatever it already has for deploying Firestore rules

The default `firebase-adminsdk` account's own role already includes the Hosting deploy permission, so it may need little or nothing added.

## The switch

1. Merge the first change. The workflow deploys the rules and the live app to Firebase Hosting, and republishes the live app on GitHub Pages.
2. On each phone, open the new address directly in Safari or Chrome. Sign in, and check that the totals and the latest drives match the old address.
3. On one phone, start a drive. Check that it appears on the other phone, then stop it and delete the test entry.
4. On each phone, add the new address to the home screen and delete the old icon. The old icon will open the demo after the next step.
5. Only after every phone passes, and the demo project is ready ([demo.md](demo.md)): merge the second change (`PAGES_SITE: demo`).
6. Open the GitHub Pages address in a private window and check for the yellow DEMO label.
7. Later, once nobody uses the old address, remove `github.io` from the Auth authorized domains and the API key's website list. The demo needs neither, because it uses its own project and key.

## Going back

- **The first merge's Hosting deploy fails, or sign-in fails at the new address:** keep using GitHub Pages, which still serves the live app. Fix it and deploy again.
- **A later deploy breaks the live app:** Firebase console, **Hosting > Release history**, choose the last good release and **Roll back**. Then revert the commit, or the next deploy brings the problem back. This doesn't roll back Firestore rules; revert those with a commit.
- **The live app is needed on GitHub Pages again:** set `PAGES_SITE` back to `live` and merge. This works until step 7, after which the two `github.io` entries must be added back first.

No data moves at any point, so there is nothing to restore in Firestore.
