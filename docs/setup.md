# Set up your own copy

You'll have your own private driving log, with your own database and your own list of who can use it. It runs on Firebase's free Spark plan.

You need a Google account, a GitHub account, and some comfort editing a few text files.

## 1. Get the code

Fork this repository, or copy it into a new one of your own. In a fork, open the **Actions** tab and turn workflows on.

Then remove what only the public demo uses:

- in `.github/workflows/deploy.yml`, the `build-pages`, `deploy-pages`, and `deploy-demo-rules` jobs
- the file `.github/workflows/reset-demo.yml`

If you'd like a public demo too, keep them and follow [demo.md](demo.md) after this guide.

## 2. Create a Firebase project

1. In the [Firebase console](https://console.firebase.google.com), add a project. You don't need Analytics.
2. **Firestore Database**: create a database in production mode.
3. **Authentication > Sign-in method**: turn on **Google**.
4. **Hosting**: choose **Get started** to create the project's default site. You can skip the commands it shows.
5. **Project settings > Your apps**: register a web app and keep its config object for step 4.

## 3. Choose who can use it

In **Firestore Database > Data**, create a collection named `access`. Add one document per person, with that person's Google email **in lowercase** as the document ID. The fields don't matter. Nobody else can get in.

The supervisors are called "Parent 1" and "Parent 2" until you name them. To set names and access together, create `access.local.json` in the shape shown in `scripts/seed-access.mjs`, save a service account key as `firebase-service-account.json`, and run `npm run seed:access`. Git ignores both files. Never commit them.

## 4. Point the app at your project

| File | Change |
| --- | --- |
| `firebase-config.js` | Your web app's config object |
| `.firebaserc` | Your project ID |
| `.github/workflows/deploy.yml` | Your project ID, wherever `driving-log-79ec6` appears |
| `firebase.json` | Your project's `firebaseapp.com` address in `frame-src` |

## 5. Let GitHub deploy it

1. In Firebase **Project settings > Service accounts**, generate a new private key.
2. In Google Cloud [IAM](https://console.cloud.google.com/iam-admin/iam), edit the `firebase-adminsdk` account and add these roles, keeping the ones it has. They can take a few minutes to apply:
   - Firebase Rules Admin
   - Firebase Hosting Admin
   - Service Usage Consumer
   - API Keys Viewer
3. In your GitHub repository, open **Settings > Secrets and variables > Actions** and add two repository secrets:
   - `FIREBASE_SERVICE_ACCOUNT`: the whole contents of the key file. Then delete the file, or keep it only as the ignored `firebase-service-account.json`.
   - `HOSTING_SITE`: your Hosting site's name. The default site is named after your project ID. It is a secret only so that a private app's address stays out of public code and logs.
4. Push to `main`. GitHub runs the tests, then deploys the database rules and the app.

## 6. Open it on your phones

Your app is at `https://YOUR-PROJECT-ID.firebaseapp.com`.

1. Open that address directly in Safari or Chrome. A link inside another app opens in a built-in browser that can't finish Google sign-in.
2. Sign in, and set your home location when asked. The app uses it to work out sunrise and sunset.
3. Choose **Add to Home Screen**.

## Good to know

### Using a different address

A site named `NAME` answers at both `NAME.firebaseapp.com` and `NAME.web.app`. The default `firebaseapp.com` address always works. For another one:

- **A different site name:** add the site in **Hosting**, put its name in `HOSTING_SITE`, and add its address under **Authentication > Settings > Authorized domains**.
- **If you restrict your API key to certain websites:** add the address there too, in Google Cloud **APIs & Services > Credentials**.
- **Phones that block pop-ups:** the app falls back to a redirect sign-in, which Safari and Chrome only allow on the default `firebaseapp.com` address. [Google explains the options](https://firebase.google.com/docs/auth/web/redirect-best-practices).

### Undoing a bad deploy

In the Firebase console, open **Hosting**, find the last good release in the release history, and roll back to it. Then revert the commit, or the next deploy brings the problem back. This doesn't undo a change to the database rules; revert those with a commit.

### Other states

The goals of 50 hours total and 10 at night are written into `app.js`. Search for `3000` and `600`, which are minutes, and for the printed summary's `Ohio requirement` line.

## Local development

You need Node 24 or later, and Java 25 or later for the Firebase emulators.

```bash
npm install
npm test
```

To run the app against local emulators, with nothing touching your real project, use three terminals:

```bash
npm run emulators
```

```bash
npm run seed:demo
```

```bash
python3 -m http.server 5173
```

Then open `http://localhost:5173/?emulator` and sign in on the emulator's page as `demo@example.com`. Without `?emulator`, the page uses your live project.

## Data model

| Document | What it holds |
| --- | --- |
| `drives/{id}` | One drive. Timed drives have `startTime` and `endTime`; duration-only ones have `manualDate`, `manualMinutes`, and `manualClass`. All have `sortTime`, `dayMinutes`, `nightMinutes`, `supervisor`, `supervisorName`, `conditions`, `notes`, and a `schemaVersion` so the app can update older entries. |
| `meta/config` | Home location, permit issue date, and supervisor names |
| `meta/active` | The drive in progress, or `{ empty: true }` |
| `access/{email}` | Who may use the app. Only the database rules can read it. |
