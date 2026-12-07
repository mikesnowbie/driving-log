// Export every document in `drives` and `meta` to a local JSON file.
// Usage: node scripts/backup.mjs <output.json>
// Needs firebase-service-account.json (gitignored) in the repo root.
import { readFileSync, writeFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const out = process.argv[2];
if (!out) { console.error("Usage: node scripts/backup.mjs <output.json>"); process.exit(1); }

const sa = JSON.parse(readFileSync(new URL("../firebase-service-account.json", import.meta.url)));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const dump = { exportedAt: new Date().toISOString(), collections: {} };
for (const name of ["drives", "meta"]) {
  const snap = await db.collection(name).get();
  dump.collections[name] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  console.log(`${name}: ${snap.size} documents`);
}
writeFileSync(out, JSON.stringify(dump, null, 2));
console.log(`Wrote ${out}`);
