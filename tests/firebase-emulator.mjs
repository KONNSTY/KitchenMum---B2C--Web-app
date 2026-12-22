// Run only with the local Auth and Firestore emulators for demo-kitchenmum.
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { collection, getDocsFromServer, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getFirestore, serverTimestamp, setDoc, updateDoc, terminate } from "firebase/firestore";

const app = initializeApp({ projectId: "demo-kitchenmum", apiKey: "demo-only" });
const auth = getAuth(app);
const db = getFirestore(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
const denied = { code: "permission-denied" };
// Seed server-owned fields only on the loopback demo emulator.
async function mirror(uid, fields) {
  const url = "http://127.0.0.1:8080/v1/projects/demo-kitchenmum/databases/(default)" +
    "/documents/accounts/" + uid + "?updateMask.fieldPaths=subscription";
  const response = await fetch(url, {
    method: "PATCH", redirect: "error",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { subscription: { mapValue: { fields } } } }),
  });
  assert.equal(response.status, 200);
}

try {
  const email = `qa-${crypto.randomUUID()}@example.com`;
  const { user } = await createUserWithEmailAndPassword(auth, email, crypto.randomUUID());
  const account = doc(db, "accounts", user.uid);
  const profile = {
    displayName: "Test", email, settings: {}, subscription: { plan: "free", status: "free" },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  const paid = { plan: "plus_monthly", status: "trialing" };
  await assert.rejects(setDoc(account, { ...profile, subscription: paid }), denied);
  await setDoc(account, profile);
  const rename = displayName => updateDoc(account, { displayName, updatedAt: serverTimestamp() });
  await rename("Test 2");
  await assert.rejects(getDocsFromServer(collection(db, "accounts")), denied);
  await assert.rejects(updateDoc(account, { subscription: paid, updatedAt: serverTimestamp() }), denied);

  const snapshot = {
    plan: { stringValue: paid.plan }, status: { stringValue: paid.status },
    currentPeriodStart: { stringValue: "2026-12-22T09:00:00.123456+00:00" },
    currentPeriodEnd: { stringValue: "2027-01-05T09:00:00Z" },
    cancelAtPeriodEnd: { booleanValue: false },
  };
  await mirror(user.uid, snapshot);
  await rename("Plus Test");
  const saved = (await getDocFromServer(account)).data();
  assert.equal(saved.displayName, "Plus Test");
  assert.equal(saved.subscription.currentPeriodEnd, snapshot.currentPeriodEnd.stringValue);
  for (const [field, value] of Object.entries({
    plan: "plus_yearly", status: "active", currentPeriodStart: null,
    currentPeriodEnd: "2028-01-05T09:00:00Z", cancelAtPeriodEnd: true,
  })) {
    await assert.rejects(updateDoc(account, {
      ["subscription." + field]: value, updatedAt: serverTimestamp(),
    }), denied);
  }
  for (const invalid of [
    { currentPeriodEnd: { stringValue: "invalid" } },
    { cancelAtPeriodEnd: { stringValue: "false" } },
    { unexpected: { booleanValue: true } },
  ]) {
    await mirror(user.uid, { ...snapshot, ...invalid });
    await assert.rejects(rename("Rejected"), denied);
  }
  await mirror(user.uid, { ...snapshot, currentPeriodEnd: { nullValue: null } });
  await rename("Nullable period");
  const other = doc(db, "accounts", crypto.randomUUID());
  await assert.rejects(getDocFromServer(other), denied);
  await assert.rejects(deleteDoc(other), denied);
  await deleteDoc(account);
  await signOut(auth);
  await assert.rejects(getDocFromServer(account), denied);
  console.log("Firebase emulator checks passed");
} finally {
  await terminate(db);
  await deleteApp(app);
}
