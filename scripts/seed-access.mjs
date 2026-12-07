// Write the allowlist and supervisor labels to the live Firestore project.
//
// Usage: node scripts/seed-access.mjs [access.local.json] [--dry-run]
//
// access.local.json is gitignored and never committed. Shape:
// {
//   "people": [
//     { "email": "parent.one@example.com", "supervisorId": "parent1", "label": "Parent 1" },
//     { "email": "parent.two@example.com", "supervisorId": "parent2", "label": "Parent 2" }
//   ]
// }
//
// Each person becomes access/{lowercase email}. Their supervisorId and label
// become meta/config.supervisors, merged so location and permit date stay.
// Needs firebase-service-account.json (gitignored) in the repo root.
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const file = args.find((a) => !a.startsWith("--")) || "access.local.json";

const { people } = JSON.parse(readFileSync(file, "utf8"));
if (!Array.isArray(people) || people.length === 0) throw new Error("No people in " + file);
for (const p of people) {
  if (!p.email || !p.supervisorId || !p.label) throw new Error("Each person needs email, supervisorId, label");
}

const supervisors = people.map((p) => ({ id: p.supervisorId, label: p.label }));
console.log(`${dryRun ? "[dry run] " : ""}${people.length} access documents; supervisors: ${supervisors.map((s) => s.id).join(", ")}`);
if (dryRun) process.exit(0);

const sa = JSON.parse(readFileSync(new URL("../firebase-service-account.json", import.meta.url)));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const batch = db.batch();
for (const p of people) {
  batch.set(db.collection("access").doc(p.email.trim().toLowerCase()), { supervisorId: p.supervisorId });
}
batch.set(db.collection("meta").doc("config"), { supervisors }, { merge: true });
await batch.commit();
console.log("Done.");
