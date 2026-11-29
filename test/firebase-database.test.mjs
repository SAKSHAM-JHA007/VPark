import test from 'node:test';
import assert from 'node:assert/strict';
import { firebaseConfig, getRealtimeDb, ref, set, get, onValue, push, update, remove } from '../src/lib/firebase.ts';
import { getAdminApp, getAdminDatabase } from '../src/lib/firebase-admin.ts';

test('Firebase Realtime Database Configuration & Integration', async (t) => {
  await t.test('client config contains valid project ID and regional databaseURL', () => {
    assert.equal(firebaseConfig.projectId, 'vpark-2cc07');
    assert.ok(
      firebaseConfig.databaseURL.includes('vpark-2cc07-default-rtdb.asia-southeast1.firebasedatabase.app'),
      `Expected regional asia-southeast1 RTDB URL, got: ${firebaseConfig.databaseURL}`
    );
  });

  await t.test('client module re-exports core Realtime Database functions', () => {
    assert.equal(typeof getRealtimeDb, 'function');
    assert.equal(typeof ref, 'function');
    assert.equal(typeof set, 'function');
    assert.equal(typeof get, 'function');
    assert.equal(typeof onValue, 'function');
    assert.equal(typeof push, 'function');
    assert.equal(typeof update, 'function');
    assert.equal(typeof remove, 'function');
  });

  await t.test('admin SDK initializes with matching databaseURL and project ID', () => {
    const adminApp = getAdminApp();
    assert.ok(adminApp, 'Admin app should initialize');
    assert.equal(adminApp.options.projectId, 'vpark-2cc07');
    assert.ok(
      adminApp.options.databaseURL.includes('vpark-2cc07-default-rtdb.asia-southeast1.firebasedatabase.app'),
      `Expected matching admin databaseURL, got: ${adminApp.options.databaseURL}`
    );

    const adminDb = getAdminDatabase();
    assert.ok(adminDb, 'Admin database instance should be returned');
    assert.equal(typeof adminDb.ref, 'function');
  });
});
