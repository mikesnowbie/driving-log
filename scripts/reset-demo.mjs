// Nightly reset of the public demo: delete every visitor's copy that is from
// an earlier day, and anonymous accounts unused for a week. The demo page fills
// in the original demo data again for anyone who has it open or comes back.
//
// Usage: node scripts/reset-demo.mjs
// Needs DEMO_FIREBASE_SERVICE_ACCOUNT, a key for the demo project only. With
// FIRESTORE_EMULATOR_HOST set to a local address it uses the emulator instead.
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { demoConfig } from "../demo-config.js";
import { demoDay } from "../demo-data.js";
import { firebaseConfig } from "../firebase-config.js";

const WEEK = 7 * 24 * 3600000;

// This script deletes data, so it runs only against the demo project.
export function checkTarget(projectId) {
  if (projectId === firebaseConfig.projectId) throw new Error("Refusing to run: this is the live project");
  if (projectId !== demoConfig.projectId) throw new Error("Refusing to run: the key is not for the demo project");
}

export async function deleteOldSandboxes(db, today = demoDay()) {
  let deleted = 0;
  // listDocuments also finds copies whose own document is already gone.
  for (const ref of await db.collection("sandboxes").listDocuments()) {
    const snap = await ref.get();
    if (snap.exists && snap.data().day === today) continue;
    // The day stamp goes last: open pages refill when it disappears.
    for (const sub of await ref.listCollections()) await db.recursiveDelete(sub);
    await ref.delete();
    deleted++;
  }
  return deleted;
}

export async function deleteOldVisitors(auth, now = Date.now()) {
  const old = [];
  let page;
  do {
    page = await auth.listUsers(1000, page && page.pageToken);
    for (const user of page.users) {
      const { lastRefreshTime, lastSignInTime, creationTime } = user.metadata;
      const seen = new Date(lastRefreshTime || lastSignInTime || creationTime).getTime();
      if (user.providerData.length === 0 && now - seen > WEEK) old.push(user.uid);
    }
  } while (page.pageToken);
  for (let i = 0; i < old.length; i += 1000) await auth.deleteUsers(old.slice(i, i + 1000));
  return old.length;
}

async function main() {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  if (emulator) {
    if (!/^(127\.0\.0\.1|localhost):/.test(emulator)) throw new Error("FIRESTORE_EMULATOR_HOST is not local");
    initializeApp({ projectId: demoConfig.projectId });
    console.log(`Deleted ${await deleteOldSandboxes(getFirestore())} old demo copies in the emulator`);
    return;
  }
  if (!process.env.DEMO_FIREBASE_SERVICE_ACCOUNT) throw new Error("DEMO_FIREBASE_SERVICE_ACCOUNT is not set");
  const key = JSON.parse(process.env.DEMO_FIREBASE_SERVICE_ACCOUNT);
  checkTarget(key.project_id);
  initializeApp({ credential: cert(key), projectId: key.project_id });
  console.log(`Deleted ${await deleteOldSandboxes(getFirestore())} old demo copies`);
  console.log(`Deleted ${await deleteOldVisitors(getAuth())} unused anonymous accounts`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
