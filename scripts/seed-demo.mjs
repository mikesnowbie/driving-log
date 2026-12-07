// Fill the local Firebase emulators with invented demo data for screenshots
// and trying the app. Never touches the live project.
//
// Usage (with `npm run emulators` running in another terminal):
//   npm run seed:demo
// Then open http://localhost:<port>/?emulator and sign in as demo@example.com
// in the emulator's sign-in page.
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getSunTimes } from "../sun.js";
import { firebaseConfig } from "../firebase-config.js";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1") && !process.env.FIRESTORE_EMULATOR_HOST.startsWith("localhost")) {
  throw new Error("Refusing to seed: FIRESTORE_EMULATOR_HOST is not local");
}
// The app talks to the emulator under its own project id, so seed that one.
initializeApp({ projectId: firebaseConfig.projectId });
const db = getFirestore();

const LAT = 39.7589, LON = -84.1916; // Dayton, Ohio
const SUPERVISORS = [{ id: "parent1", label: "Parent 1" }, { id: "parent2", label: "Parent 2" }];

function split(startMs, endMs) {
  let day = 0;
  for (let t = startMs; t < endMs; t += 60000) {
    const { sunrise, sunset } = getSunTimes(new Date(new Date(t).setHours(0, 0, 0, 0)), LAT, LON);
    if (t >= sunrise.getTime() && t < sunset.getTime()) day++;
  }
  const total = Math.round((endMs - startMs) / 60000);
  return { dayMinutes: day, nightMinutes: total - day };
}

// [days ago, start hour, start minute, minutes, supervisor, conditions, note]
const DRIVES = [
  [58, 10, 0, 35, "parent1", ["parking"], "First time behind the wheel, empty lot"],
  [56, 16, 30, 40, "parent2", ["parking", "residential"], ""],
  [53, 11, 15, 50, "parent1", ["residential"], "Stop signs and right turns"],
  [50, 19, 0, 45, "parent1", ["residential"], "First drive after dark"],
  [47, 14, 0, 60, "parent2", ["residential"], ""],
  [44, 9, 30, 75, "parent1", ["highway"], "On-ramps and merging"],
  [41, 18, 45, 55, "parent2", ["residential", "rain"], "Light rain, wipers on"],
  [38, 13, 0, 90, "parent1", ["highway", "residential"], "Errands across town"],
  [35, 20, 0, 40, "parent1", ["highway"], ""],
  [31, 15, 30, 65, "parent2", ["residential"], "Parallel parking practice"],
  [28, 10, 0, 120, "other", ["highway"], "Road trip leg"],
  [24, 19, 30, 50, "parent2", ["residential"], ""],
  [21, 12, 0, 45, "parent1", ["parking", "residential"], "Three-point turns"],
  [17, 18, 15, 70, "parent1", ["highway", "rain"], "Night highway in rain"],
  [14, 16, 0, 55, "parent2", ["residential"], ""],
  [10, 8, 30, 80, "parent1", ["highway", "snow"], "First snow, slow and steady"],
  [6, 19, 0, 60, "parent2", ["residential"], ""],
  [3, 14, 30, 45, "parent1", ["residential"], "Grocery run"],
];

const batch = db.batch();
const now = new Date();
DRIVES.forEach(([ago, h, m, mins, sup, conditions, notes], i) => {
  const start = new Date(now); start.setDate(start.getDate() - ago); start.setHours(h, m, 0, 0);
  const startTime = start.getTime(), endTime = startTime + mins * 60000;
  const id = "demo" + String(i + 1).padStart(2, "0");
  batch.set(db.collection("drives").doc(id), {
    id, schemaVersion: 2, startTime, endTime, sortTime: startTime,
    ...split(startTime, endTime),
    supervisor: sup, supervisorName: sup === "other" ? "Family friend" : "",
    conditions, notes,
  });
});
const permit = new Date(now); permit.setDate(permit.getDate() - 60);
batch.set(db.collection("meta").doc("config"), {
  lat: LAT, lon: LON, label: "Dayton, OH", supervisors: SUPERVISORS,
  permitIssuedDate: new Date(permit.toDateString() + " 12:00").getTime(),
});
batch.set(db.collection("meta").doc("active"), { empty: true });
batch.set(db.collection("access").doc("demo@example.com"), { supervisorId: "parent1" });
await batch.commit();
console.log(`Seeded ${DRIVES.length} demo drives, config, and access for demo@example.com`);
