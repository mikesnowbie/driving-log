// Fill the local Firebase emulators with invented demo data for screenshots
// and trying the app. Never touches the live project.
//
// Usage (with `npm run emulators` running in another terminal):
//   npm run seed:demo
// Then open http://localhost:<port>/?emulator and sign in as demo@example.com
// in the emulator's sign-in page.
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { demoData } from "../demo-data.js";
import { firebaseConfig } from "../firebase-config.js";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1") && !process.env.FIRESTORE_EMULATOR_HOST.startsWith("localhost")) {
  throw new Error("Refusing to seed: FIRESTORE_EMULATOR_HOST is not local");
}
// The app talks to the emulator under its own project id, so seed that one.
initializeApp({ projectId: firebaseConfig.projectId });
const db = getFirestore();

const { drives, config } = demoData();
const batch = db.batch();
drives.forEach((drive) => batch.set(db.collection("drives").doc(drive.id), drive));
batch.set(db.collection("meta").doc("config"), config);
batch.set(db.collection("meta").doc("active"), { empty: true });
batch.set(db.collection("access").doc("demo@example.com"), { supervisorId: "parent1" });
await batch.commit();
console.log(`Seeded ${drives.length} demo drives, config, and access for demo@example.com`);
