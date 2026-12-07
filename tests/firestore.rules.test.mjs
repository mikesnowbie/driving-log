// Firestore rules tests. Run with `npm test` (starts the Firestore emulator).
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

const ALLOWED = "allowed@example.com";
const OUTSIDER = "outsider@example.com";

const validDrive = {
  id: "d1", schemaVersion: 2, sortTime: 1700000000000,
  dayMinutes: 30, nightMinutes: 15, supervisor: "parent1",
};

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-driving-log",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});

after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "access", ALLOWED), { supervisorId: "parent1" });
    await setDoc(doc(db, "drives", "d1"), validDrive);
    await setDoc(doc(db, "meta", "config"), { lat: 39.7589, lon: -84.1916 });
  });
});

const as = (email, verified = true) =>
  env.authenticatedContext("uid-" + email, { email, email_verified: verified }).firestore();

describe("allowed, verified user", () => {
  test("reads drives and config", async () => {
    const db = as(ALLOWED);
    await assertSucceeds(getDocs(collection(db, "drives")));
    await assertSucceeds(getDoc(doc(db, "meta", "config")));
  });
  test("creates, updates, and deletes a valid drive", async () => {
    const db = as(ALLOWED);
    await assertSucceeds(setDoc(doc(db, "drives", "d2"), { ...validDrive, id: "d2" }));
    await assertSucceeds(setDoc(doc(db, "drives", "d2"), { ...validDrive, id: "d2", dayMinutes: 45 }));
    await assertSucceeds(deleteDoc(doc(db, "drives", "d2")));
  });
  test("writes meta documents", async () => {
    await assertSucceeds(setDoc(doc(as(ALLOWED), "meta", "active"), { empty: true }));
  });
  test("is matched case-insensitively on email", async () => {
    await assertSucceeds(getDoc(doc(as("Allowed@Example.com"), "meta", "config")));
  });
  test("cannot write a drive with a bad shape", async () => {
    const db = as(ALLOWED);
    await assertFails(setDoc(doc(db, "drives", "d3"), { id: "d3" }));
    await assertFails(setDoc(doc(db, "drives", "d3"), { ...validDrive, id: "d3", dayMinutes: -5 }));
    await assertFails(setDoc(doc(db, "drives", "d3"), { ...validDrive, id: "d3", nightMinutes: 2000 }));
    await assertFails(setDoc(doc(db, "drives", "d3"), { ...validDrive, id: "d3", sortTime: "soon" }));
  });
  test("cannot read or change the allowlist", async () => {
    const db = as(ALLOWED);
    await assertFails(getDoc(doc(db, "access", ALLOWED)));
    await assertFails(getDocs(collection(db, "access")));
    await assertFails(setDoc(doc(db, "access", OUTSIDER), { supervisorId: "x" }));
    await assertFails(deleteDoc(doc(db, "access", ALLOWED)));
  });
  test("cannot touch collections outside the app", async () => {
    await assertFails(setDoc(doc(as(ALLOWED), "other", "x"), { a: 1 }));
  });
});

describe("everyone else is denied", () => {
  const cases = {
    "allowed email but unverified": () => as(ALLOWED, false),
    "verified email not on the allowlist": () => as(OUTSIDER),
    "signed out": () => env.unauthenticatedContext().firestore(),
  };
  for (const [name, dbFor] of Object.entries(cases)) {
    test(name, async () => {
      const db = dbFor();
      await assertFails(getDoc(doc(db, "meta", "config")));
      await assertFails(getDocs(collection(db, "drives")));
      await assertFails(setDoc(doc(db, "drives", "d9"), { ...validDrive, id: "d9" }));
      await assertFails(deleteDoc(doc(db, "drives", "d1")));
      await assertFails(setDoc(doc(db, "meta", "active"), { empty: true }));
      await assertFails(setDoc(doc(db, "access", OUTSIDER), { supervisorId: "x" }));
    });
  }
});
