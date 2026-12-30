// The demo backend: the same exports as backend.js, on a separate Firebase
// project that holds only invented data. scripts/collect-site.mjs publishes it
// under the name backend.js, and the live backend and config are left out.
//
// Each visitor is signed in anonymously and gets a private copy of the demo
// log at sandboxes/{uid}, so nobody sees or spoils anyone else's changes. The
// copy starts from demo-data.js and goes back to it every night: a scheduled
// job deletes old copies (scripts/reset-demo.mjs), and this file fills in a
// fresh one whenever the copy is missing or from an earlier day.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import * as fs from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import * as fa from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { demoConfig } from "./demo-config.js";
import { demoData, demoDay } from "./demo-data.js";

export const DEMO = true;

const app = initializeApp(demoConfig);
const store = fs.getFirestore(app);
const realAuth = fa.getAuth(app);
if (["localhost", "127.0.0.1"].includes(location.hostname) &&
    new URLSearchParams(location.search).has("emulator")) {
  fa.connectAuthEmulator(realAuth, "http://127.0.0.1:9099", { disableWarnings: true });
  fs.connectFirestoreEmulator(store, "127.0.0.1", 8080);
}

// app.js names documents ("drives", id) before anyone is signed in, so a
// reference stays a plain path until it is used.
let uid = null;
const base = () => ["sandboxes", uid];
const realDoc = (path) => fs.doc(store, ...base(), ...path);
const realCollection = (path) => fs.collection(store, ...base(), ...path);

export const db = {};
export const collection = (_db, name) => ({ list: true, path: [name] });
export const doc = (_db, name, id) => ({ path: [name, id] });
export const getDoc = (ref) => fs.getDoc(realDoc(ref.path));
export const setDoc = (ref, data, options) => fs.setDoc(realDoc(ref.path), data, options || {});
export const deleteDoc = (ref) => fs.deleteDoc(realDoc(ref.path));
export function onSnapshot(ref, next, onError) {
  if (ref.list) return fs.onSnapshot(realCollection(ref.path), next, onError);
  // The settings are missing only while a copy is being replaced. Skip that
  // moment, or the app would ask the visitor to set a location.
  return fs.onSnapshot(realDoc(ref.path), (snap) => { if (snap.exists()) next(snap); }, onError);
}
export function writeBatch() {
  const batch = fs.writeBatch(store);
  return {
    set: (ref, data) => { batch.set(realDoc(ref.path), data); },
    commit: () => batch.commit(),
  };
}

// Put the visitor's copy back to the original demo data.
async function refill() {
  const old = await fs.getDocs(realCollection(["drives"]));
  const { drives, config } = demoData();
  const keep = new Set(drives.map((drive) => drive.id));
  const extra = old.docs.filter((d) => !keep.has(d.id));
  for (let i = 0; i < extra.length; i += 400) {
    const batch = fs.writeBatch(store);
    extra.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  const batch = fs.writeBatch(store);
  drives.forEach((drive) => batch.set(realDoc(["drives", drive.id]), drive));
  batch.set(realDoc(["meta", "config"]), config);
  batch.set(realDoc(["meta", "active"]), { empty: true });
  batch.set(realDoc([]), { day: demoDay() });
  await batch.commit();
}

// Refill the copy if it is missing or from an earlier day, once at a time.
let freshDay = null;
let freshening = null;
function freshen() {
  freshening ??= (async () => {
    const today = demoDay();
    const stamp = await fs.getDoc(realDoc([]));
    if (!stamp.exists() || stamp.data().day !== today) await refill();
    freshDay = today;
  })().finally(() => { freshening = null; });
  return freshening;
}

async function start() {
  await realAuth.authStateReady();
  const user = realAuth.currentUser || (await fa.signInAnonymously(realAuth)).user;
  uid = user.uid;
  await freshen();
  // A page left open overnight resets when the nightly job removes the stamp,
  // or, if that job didn't run, once the page sees that the day has changed.
  fs.onSnapshot(realDoc([]), (snap) => {
    if (!snap.exists() && !snap.metadata.fromCache) freshen().catch(console.error);
  }, console.error);
  const checkDay = () => { if (freshDay !== demoDay()) freshen().catch(console.error); };
  setInterval(checkDay, 5 * 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkDay();
  });
}

// To app.js every visitor is the same made-up user, with no account to manage.
const visitor = { displayName: "Demo visitor", email: "demo@example.com" };
export const auth = { currentUser: visitor };
export const googleProvider = null;
export function onAuthStateChanged(_auth, next) {
  start().then(() => next(visitor), (err) => {
    console.error(err);
    document.getElementById("auth-root").innerHTML =
      '<p style="padding:3rem 1rem; text-align:center;">The demo database can\'t be reached right now. Please try again later.</p>';
  });
  return () => {};
}
export const getRedirectResult = async () => null;
const noSignIn = async () => { throw new Error("The demo has no sign-in"); };
export const signInWithPopup = noSignIn;
export const signInWithRedirect = noSignIn;
export const signOut = noSignIn;

const remembered = new Map();
export const storage = {
  getItem: (key) => remembered.get(key) ?? null,
  setItem: (key, value) => { remembered.set(key, String(value)); },
};

// A label that stays on screen, above the pop-up forms too, so nobody logs a
// real drive here. The demo also doesn't offer to read the phone's location.
document.title = "Driving log demo";
document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", "Drive log DEMO");
const label = document.createElement("div");
label.id = "demo-label";
label.setAttribute("role", "note");
label.innerHTML = "<strong>DEMO</strong> · Invented data, resets every night";
const style = document.createElement("style");
style.textContent = `
  #demo-label {
    position: fixed; inset: 0 0 auto 0; z-index: 200;
    padding: calc(8px + env(safe-area-inset-top)) 12px 8px;
    background: #ffd54a; color: #1a1a18;
    font-size: 14px; line-height: 20px; text-align: center;
    border-bottom: 2px solid #1a1a18;
  }
  body { padding-top: calc(54px + env(safe-area-inset-top)); }
  .modal-overlay { padding-top: calc(62px + env(safe-area-inset-top)); }
  #cfg-geolocate, #cfg-geolocate + div { display: none; }
`;
document.head.append(style);
document.body.prepend(label);
