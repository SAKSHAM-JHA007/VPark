import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { read, setupApp } from './support/harness.mjs';
import {
  REMEMBERED_AUTH_STORAGE_KEY,
  clearAllRememberedAuth,
  forgetRememberedAccount,
  getRememberedAuth,
  markExplicitSignOut,
  saveRememberedLogin,
  setRememberPreference,
  updateRememberedProfile,
} from '../src/lib/rememberedAuth.ts';

function makeMemoryStorage() {
  const map = new Map();
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

describe('Remembered login info & preferences', () => {
  it('saves, recalls, and updates full login/onboarding info and legacy keys', () => {
    const storage = makeMemoryStorage();
    saveRememberedLogin(
      {
        uid: 'fb_u1',
        email: 'Driver@Example.com',
        name: 'Asha Rao',
        intent: 'driver',
      },
      storage
    );

    const first = getRememberedAuth(storage);
    assert.equal(first.rememberMe, true);
    assert.equal(first.explicitSignOut, false);
    assert.equal(first.activeAccount?.email, 'driver@example.com');
    assert.equal(storage.getItem('vpark_remembered_email'), 'driver@example.com');

    updateRememberedProfile(
      {
        phone: '+919876543210',
        plateNumber: 'KA-04-MB-1234',
        vehicleType: 'EV',
        onboardingCompleted: true,
      },
      storage
    );

    const updated = getRememberedAuth(storage);
    assert.equal(updated.activeAccount?.phone, '+919876543210');
    assert.equal(updated.activeAccount?.plateNumber, 'KA-04-MB-1234');
    assert.equal(updated.activeAccount?.vehicleType, 'EV');
    assert.equal(updated.activeAccount?.onboardingCompleted, true);
  });

  it('migrates legacy vpark_remembered_email cleanly', () => {
    const storage = makeMemoryStorage();
    storage.setItem('vpark_remembered_email', 'legacy@example.com');
    storage.setItem('vpark_remembered_name', 'Legacy User');

    const loaded = getRememberedAuth(storage);
    assert.equal(loaded.activeAccount?.email, 'legacy@example.com');
    assert.equal(loaded.activeAccount?.name, 'Legacy User');
    assert.ok(storage.getItem(REMEMBERED_AUTH_STORAGE_KEY));
  });

  it('preserves remembered hint on explicit sign-out while blocking silent restore', () => {
    const storage = makeMemoryStorage();
    saveRememberedLogin({ email: 'host@example.com', intent: 'provider' }, storage);

    const afterLogout = markExplicitSignOut(storage);
    assert.equal(afterLogout.explicitSignOut, true);
    assert.equal(afterLogout.activeAccount?.email, 'host@example.com');

    const afterRelogin = saveRememberedLogin({ email: 'host@example.com' }, storage);
    assert.equal(afterRelogin.explicitSignOut, false);
    assert.equal(afterRelogin.activeAccount?.intent, 'provider');
  });

  it('forgets accounts and clears storage when Remember me is turned off', () => {
    const storage = makeMemoryStorage();
    saveRememberedLogin({ email: 'one@example.com', name: 'One' }, storage);
    saveRememberedLogin({ email: 'two@example.com', name: 'Two' }, storage);

    assert.equal(getRememberedAuth(storage).recentAccounts.length, 2);

    const afterForget = forgetRememberedAccount('two@example.com', storage);
    assert.equal(afterForget.activeAccount?.email, 'one@example.com');
    assert.equal(afterForget.recentAccounts.length, 1);

    setRememberPreference(false, undefined, storage);
    assert.equal(getRememberedAuth(storage).activeAccount, null);
    assert.equal(getRememberedAuth(storage).recentAccounts.length, 0);
    assert.equal(storage.getItem('vpark_remembered_email'), null);

    clearAllRememberedAuth(storage);
    assert.equal(getRememberedAuth(storage).rememberMe, true);
    assert.equal(getRememberedAuth(storage).activeAccount, null);
  });
});

describe('Google auth onboarding state & user projection', () => {
  it('returns needsOnboarding=true initially and needsOnboarding=false after onboarding without a vehicle', async () => {
    const app = await setupApp();
    try {
      const googleRoute = await import('../src/app/api/auth/google/route.ts');
      const onboardingRoute = await import('../src/app/api/auth/onboarding/route.ts');

      // 1. First-time Host login
      const firstRes = await googleRoute.POST(
        app.request('POST', '/api/auth/google', {
          body: {
            uid: 'host-remember-uid-1',
            email: 'newhost@example.com',
            name: 'New Host',
            intent: 'provider',
          },
        })
      );
      const firstBody = await read(firstRes);
      assert.equal(firstBody.status, 200);
      assert.equal(firstBody.json.success, true);
      assert.equal(firstBody.json.needsOnboarding, true);
      assert.equal(firstBody.json.user.firebaseUid, undefined);

      const sessionCookie = firstRes.cookies.get('vpark_session')?.value;
      assert.ok(sessionCookie, 'should issue session cookie');

      // 2. Host completes onboarding (no vehicle needed!)
      const obRes = await onboardingRoute.POST(
        app.request('POST', '/api/auth/onboarding', {
          token: sessionCookie,
          body: {
            fullName: 'New Host',
            providerType: 'OWNER',
            acceptTerms: true,
          },
        })
      );
      const obBody = await read(obRes);
      assert.equal(obBody.status, 200);
      assert.equal(obBody.json.success, true);

      // 3. Subsequent Google login should NOT force onboarding again
      const secondRes = await googleRoute.POST(
        app.request('POST', '/api/auth/google', {
          body: {
            uid: 'host-remember-uid-1',
            email: 'newhost@example.com',
            name: 'New Host',
            intent: 'provider',
          },
        })
      );
      const secondBody = await read(secondRes);
      assert.equal(secondBody.status, 200);
      assert.equal(secondBody.json.needsOnboarding, false);
      assert.equal(secondBody.json.user.firebaseUid, undefined);
    } finally {
      app.cleanup();
    }
  });
});
