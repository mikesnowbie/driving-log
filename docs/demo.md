# The public demo

GitHub Pages serves the real app on a second Firebase project that holds only invented data. It shares no project, key, database, or account with the live log.

## How it resets

- Each visitor is signed in anonymously and gets a private copy of the original demo data at `sandboxes/{uid}`. They can start and stop drives, edit, and delete, and it is all saved in Firestore.
- Every night at about 3 or 4 a.m. in Ohio, `.github/workflows/reset-demo.yml` deletes the copies from earlier days, and anonymous accounts unused for a week.
- The page fills in the original data again for anyone who comes back, or who left it open. It does this from the date alone, so the demo still resets if GitHub pauses the schedule, which it does after 60 days without repository activity.

Visitors don't see each other's drives. A single shared log would let one visitor empty it, or write something offensive, for everyone else until the next reset.

The demo project should stay on the free Spark plan. If someone abuses it, the daily free quota runs out and the demo shows "try again later" until the next day; nothing is billed.

## Setting it up

The demo project, its web app, and `demo-config.js` already exist here. For a fork:

1. Create a second Firebase project, on the Spark plan: `npx firebase projects:create DEMO-ID`.
2. Register a web app (`npx firebase apps:create WEB "Demo" --project DEMO-ID`) and copy its config into `demo-config.js`.
3. Create the database, deploy the rules, and turn on anonymous sign-in: `npx firebase deploy --only auth,firestore:rules --config firebase.demo.json --project DEMO-ID`. If a brand-new project answers "permission denied", wait a minute and try again.

Then, before the demo is published:

4. In the demo project's console, open **Project settings > Service accounts** and generate a new private key. Save it as a repository secret: `gh secret set DEMO_FIREBASE_SERVICE_ACCOUNT < the-downloaded-file.json`. Then delete the downloaded file.
5. The key's account can reset the demo but not deploy its rules. In Google Cloud **IAM** for the demo project, edit the `firebase-adminsdk` account and add two roles, keeping the ones it has. They can take a few minutes to apply:
   - Service Usage Consumer (`roles/serviceusage.serviceUsageConsumer`)
   - Firebase Rules Admin (`roles/firebaserules.admin`)
6. Set `PAGES_SITE: demo` in `.github/workflows/deploy.yml`, add the nightly `schedule` to `reset-demo.yml`, and merge.
7. Run **Actions > Reset the demo** once by hand to check it.

## Running it locally

With `npm run emulators:demo` in one terminal, run this in another:

```bash
npm run site:demo && python3 -m http.server 5174 --directory _site/demo
```

Then open `http://localhost:5174/?emulator`.
