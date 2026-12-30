// The published demo must stay cut off from the live project, keep visitors
// apart, and go back to its original data.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { NOT_IN_DEMO, SITES, collectSite } from "../scripts/collect-site.mjs";
import { checkTarget, deleteOldSandboxes, deleteOldVisitors } from "../scripts/reset-demo.mjs";
import { demoConfig } from "../demo-config.js";
import { demoData, demoDay } from "../demo-data.js";
import { firebaseConfig } from "../firebase-config.js";

const freshFolder = () => mkdtempSync(join(tmpdir(), "driving-log-site-"));
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

describe("the two sites", () => {
  test("the demo has only its own files and nothing of the live project", () => {
    const dir = freshFolder();
    assert.deepEqual(collectSite("demo", dir),
      ["app.js", "backend.js", "demo-config.js", "demo-data.js", "index.html", "manifest.json", "sun.js"]);
    const text = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    assert.ok(NOT_IN_DEMO.includes(firebaseConfig.projectId) && NOT_IN_DEMO.includes(firebaseConfig.apiKey));
    for (const value of NOT_IN_DEMO) assert.ok(!text.includes(value), "the demo mentions " + value);
  });
  test("the live site has only its own files, and the live backend", () => {
    const dir = freshFolder();
    assert.deepEqual(collectSite("live", dir),
      ["app.js", "backend.js", "firebase-config.js", "index.html", "manifest.json", "sun.js"]);
    assert.match(readFileSync(join(dir, "backend.js"), "utf8"), /export const DEMO = false/);
  });
  test("the collector refuses unknown sites and folders with other files", () => {
    assert.throws(() => collectSite("other", freshFolder()), /Unknown site/);
    const dir = freshFolder();
    writeFileSync(join(dir, "leftover.json"), "{}");
    assert.throws(() => collectSite("live", dir), /leftover\.json/);
  });
  test("both backends export every name app.js imports", () => {
    const names = read("app.js").match(/import \{([^}]+)\} from "\.\/backend\.js"/)[1]
      .split(",").map((s) => s.trim()).filter(Boolean);
    for (const site of ["live", "demo"]) {
      const text = read(SITES[site]["backend.js"]);
      const exported = [
        ...[...text.matchAll(/export (?:const|function|async function) (\w+)/g)].map((m) => m[1]),
        ...[...text.matchAll(/export \{([^}]+)\}/g)].flatMap((m) => m[1].split(",").map((s) => s.trim())),
      ];
      for (const name of names) assert.ok(exported.includes(name), `${site} backend is missing ${name}`);
    }
  });
  test("the demo has a Firebase project of its own", () => {
    for (const key of Object.keys(demoConfig)) assert.notEqual(demoConfig[key], firebaseConfig[key]);
  });
});

describe("demo rules and nightly reset", () => {
  const projectId = "demo-driving-log-public";
  let env, admin, adminDb;
  before(async () => {
    env = await initializeTestEnvironment({ projectId, firestore: { rules: read("firestore.demo.rules") } });
    admin = initializeApp({ projectId }, "demo-reset-test");
    adminDb = getFirestore(admin);
  });
  after(async () => { await env.cleanup(); await deleteApp(admin); });
  beforeEach(() => env.clearFirestore());

  const visitor = (uid, provider = "anonymous") =>
    env.authenticatedContext(uid, { firebase: { sign_in_provider: provider, identities: {} } }).firestore();
  const at = (db, uid, ...path) => doc(db, "sandboxes", uid, ...path);
  async function fill(db, uid, day = demoDay()) {
    const { drives, config } = demoData();
    for (const drive of drives) await assertSucceeds(setDoc(at(db, uid, "drives", drive.id), drive));
    await assertSucceeds(setDoc(at(db, uid, "meta", "config"), config));
    await assertSucceeds(setDoc(at(db, uid, "meta", "active"), { empty: true }));
    await assertSucceeds(setDoc(at(db, uid), { day }));
  }

  test("a visitor can fill, change, and delete in their own copy", async () => {
    const db = visitor("a");
    await fill(db, "a");
    assert.equal((await getDocs(collection(db, "sandboxes", "a", "drives"))).size, 18);
    await assertSucceeds(setDoc(at(db, "a", "meta", "active"),
      { startTime: 1, supervisor: "parent1", supervisorName: "", conditions: ["rain"], notes: "hi" }));
    await assertSucceeds(setDoc(at(db, "a", "drives", "new"), {
      id: "new", schemaVersion: 1, manualDate: 1, sortTime: 1, manualMinutes: 30, manualClass: "day",
      dayMinutes: 30, nightMinutes: 0, supervisor: "other", supervisorName: "X", conditions: [], notes: "",
    }));
    await assertSucceeds(setDoc(at(db, "a", "meta", "config"), { label: "Elsewhere" }, { merge: true }));
    await assertSucceeds(deleteDoc(at(db, "a", "drives", "new")));
  });
  test("nobody else can read or write it", async () => {
    await fill(visitor("a"), "a");
    for (const db of [visitor("b"), visitor("a", "password"), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDoc(at(db, "a", "meta", "config")));
      await assertFails(getDocs(collection(db, "sandboxes", "a", "drives")));
      await assertFails(setDoc(at(db, "a", "meta", "active"), { empty: true }));
    }
    await assertFails(getDocs(collection(visitor("a"), "sandboxes")));
    await assertFails(setDoc(doc(visitor("a"), "drives", "x"), { id: "x" }));
  });
  test("oversized or unknown fields are refused", async () => {
    const db = visitor("a");
    const drive = demoData().drives[0];
    await assertFails(setDoc(at(db, "a", "drives", "x"), { ...drive, notes: "x".repeat(2001) }));
    await assertFails(setDoc(at(db, "a", "drives", "x"), { ...drive, extra: "x" }));
    await assertFails(setDoc(at(db, "a", "drives", "x"), { ...drive, conditions: ["x".repeat(300)] }));
    await assertFails(setDoc(at(db, "a", "drives", "x"), { ...drive, dayMinutes: 1441 }));
    await assertFails(setDoc(at(db, "a", "meta", "other"), { empty: true }));
    await assertFails(setDoc(at(db, "a"), { day: demoDay(), extra: 1 }));
  });
  test("the reset deletes earlier days and leaves today's copies", async () => {
    await fill(visitor("old"), "old", "2020-01-01");
    await fill(visitor("today"), "today");
    await adminDb.doc("sandboxes/orphan/drives/x").set({ id: "x" });
    assert.equal(await deleteOldSandboxes(adminDb), 2);
    assert.equal((await adminDb.collection("sandboxes/old/drives").get()).size, 0);
    assert.equal((await adminDb.collection("sandboxes/orphan/drives").get()).size, 0);
    assert.equal((await adminDb.collection("sandboxes/today/drives").get()).size, 18);
    assert.equal((await adminDb.collection("sandboxes").listDocuments()).length, 1);
  });
  test("the reset refuses the live project, and any but the demo's", () => {
    assert.throws(() => checkTarget(firebaseConfig.projectId), /live project/);
    assert.throws(() => checkTarget("something-else"), /not for the demo/);
    checkTarget(demoConfig.projectId);
  });
  test("only anonymous accounts unused for a week are deleted", async () => {
    const now = Date.now(), ago = (days) => new Date(now - days * 86400000).toUTCString();
    const user = (uid, days, providerData = []) => ({ uid, providerData, metadata: { lastSignInTime: ago(days) } });
    let deleted;
    const auth = {
      listUsers: async () => ({ users: [user("new", 1), user("old", 8), user("google", 8, [{}])] }),
      deleteUsers: async (uids) => { deleted = uids; },
    };
    assert.equal(await deleteOldVisitors(auth, now), 1);
    assert.deepEqual(deleted, ["old"]);
  });
  test("the demo's day changes at 08:00 UTC", () => {
    assert.equal(demoDay(new Date("2027-01-02T07:59:00Z")), "2027-01-01");
    assert.equal(demoDay(new Date("2027-01-02T08:00:00Z")), "2027-01-02");
  });
});
