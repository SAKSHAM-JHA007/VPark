'use client';

import type { User as FirebaseUser } from 'firebase/auth';
import type { ProviderType, User, VehicleType } from '@/types';
import {
  consumeGoogleRedirectResult,
  getRealtimeDb,
  ref,
  get,
  set,
  waitForFirebaseAuthUser,
} from '@/lib/firebase';
import {
  getRememberedAuth,
  saveRememberedLogin,
  saveRememberedUserRecord,
  updateRememberedProfile,
  type RememberedAccountSummary,
} from '@/lib/rememberedAuth';

const RTDB_TIMEOUT_MS = 2500;

export interface RtdbRememberedProfile {
  email?: string;
  name?: string;
  photoUrl?: string;
  intent?: 'driver' | 'provider';
  phone?: string;
  providerType?: ProviderType;
  plateNumber?: string;
  vehicleType?: VehicleType;
  onboardingCompleted?: boolean;
  updatedAt?: string;
}

function withTimeout<T>(promise: Promise<T>, ms = RTDB_TIMEOUT_MS): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
  ]);
}

export async function syncRememberedProfileToRtdb(
  uid: string | undefined,
  profile: RtdbRememberedProfile
): Promise<void> {
  if (!uid || typeof window === 'undefined') return;
  try {
    const rtdb = getRealtimeDb();
    if (!rtdb) return;
    const cleanPayload: RtdbRememberedProfile = {
      ...(profile.email ? { email: profile.email } : {}),
      ...(profile.name ? { name: profile.name } : {}),
      ...(profile.photoUrl ? { photoUrl: profile.photoUrl } : {}),
      ...(profile.intent ? { intent: profile.intent } : {}),
      ...(profile.phone ? { phone: profile.phone } : {}),
      ...(profile.providerType ? { providerType: profile.providerType } : {}),
      ...(profile.plateNumber ? { plateNumber: profile.plateNumber } : {}),
      ...(profile.vehicleType ? { vehicleType: profile.vehicleType } : {}),
      ...(typeof profile.onboardingCompleted === 'boolean'
        ? { onboardingCompleted: profile.onboardingCompleted }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    await withTimeout(set(ref(rtdb, `users/${uid}/rememberedProfile`), cleanPayload));
  } catch {
    // Non-fatal if RTDB is offline or restricted by security rules
  }
}

export async function loadRememberedProfileFromRtdb(
  uid: string | undefined
): Promise<RtdbRememberedProfile | null> {
  if (!uid || typeof window === 'undefined') return null;
  try {
    const rtdb = getRealtimeDb();
    if (!rtdb) return null;
    const snapshot = await withTimeout(get(ref(rtdb, `users/${uid}/rememberedProfile`)));
    if (snapshot && snapshot.exists()) {
      return snapshot.val() as RtdbRememberedProfile;
    }
  } catch {
    // Non-fatal if RTDB is offline or restricted by security rules
  }
  return null;
}

export interface ServerAuthExchangeResult {
  success: boolean;
  user?: User;
  needsOnboarding?: boolean;
  isMasterAdmin?: boolean;
  rememberedProfile?: RememberedAccountSummary | null;
  error?: string;
}

export async function exchangeFirebaseUserForSession(
  fbUser: FirebaseUser,
  options: {
    intent?: 'driver' | 'provider';
    rememberMe?: boolean;
    acceptTerms?: boolean;
    silentRestore?: boolean;
  } = {}
): Promise<ServerAuthExchangeResult> {
  const rememberedState = getRememberedAuth();
  const rememberMe =
    typeof options.rememberMe === 'boolean' ? options.rememberMe : rememberedState.rememberMe;
  const matchedLocal =
    rememberedState.recentAccounts.find(
      (a) => a.email.toLowerCase() === (fbUser.email || '').trim().toLowerCase()
    ) || (rememberedState.activeAccount?.email.toLowerCase() === (fbUser.email || '').trim().toLowerCase()
      ? rememberedState.activeAccount
      : null);

  const effectiveIntent = options.intent || matchedLocal?.intent || 'driver';

  let idToken = '';
  try {
    idToken = await fbUser.getIdToken();
  } catch {
    idToken = await fbUser.getIdToken(true);
  }

  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idToken,
      uid: fbUser.uid,
      email: fbUser.email,
      name: fbUser.displayName,
      photoUrl: fbUser.photoURL,
      intent: effectiveIntent,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    return {
      success: false,
      error: data.error || 'Google sign-in failed.',
    };
  }

  let user: User = data.user;
  let needsOnboarding = Boolean(data.needsOnboarding);

  // Pull any cross-device remembered profile from Firebase RTDB
  const rtdbProfile = await loadRememberedProfileFromRtdb(fbUser.uid);
  const mergedPhone = user.phone || rtdbProfile?.phone || matchedLocal?.phone;
  const mergedProviderType = user.providerType || rtdbProfile?.providerType || matchedLocal?.providerType;
  const mergedPlate = user.vehicles?.[0]?.plateNumber || rtdbProfile?.plateNumber || matchedLocal?.plateNumber;
  const mergedVehicleType = user.vehicles?.[0]?.type || rtdbProfile?.vehicleType || matchedLocal?.vehicleType;
  const previouslyOnboarded = Boolean(
    !needsOnboarding || rtdbProfile?.onboardingCompleted || matchedLocal?.onboardingCompleted
  );

  // If the server store lost ephemeral state (e.g. serverless cold start) and the user already
  // completed onboarding & accepted terms before, replay onboarding silently on restore.
  if (options.silentRestore && needsOnboarding && previouslyOnboarded && (user.name || fbUser.displayName)) {
    try {
      const obRes = await fetch('/api/auth/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: user.name || fbUser.displayName || rtdbProfile?.name || matchedLocal?.name,
          phone: mergedPhone,
          email: user.email || fbUser.email,
          providerType: effectiveIntent === 'provider' ? mergedProviderType || 'OWNER' : undefined,
          acceptTerms: true,
        }),
      });
      const obData = await obRes.json();
      if (obRes.ok && obData.success && obData.user) {
        user = obData.user;
        needsOnboarding = false;
      }

      if (mergedPlate && (!user.vehicles || user.vehicles.length === 0)) {
        const vRes = await fetch('/api/user/vehicles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: mergedVehicleType || 'SEDAN',
            makeModel: 'Primary Vehicle',
            plateNumber: mergedPlate,
            isEv: mergedVehicleType === 'EV',
          }),
        });
        const vData = await vRes.json();
        if (vRes.ok && vData.success && vData.user) {
          user = vData.user;
        }
      }
    } catch {
      // Non-fatal: continue with authenticated session
    }
  }

  let updatedRemembered: RememberedAccountSummary | null = null;
  if (rememberMe && (user.email || fbUser.email)) {
    const saved = saveRememberedLogin({
      uid: fbUser.uid,
      email: user.email || fbUser.email || '',
      name: user.name || fbUser.displayName || rtdbProfile?.name,
      photoUrl: user.photoUrl || user.avatarUrl || fbUser.photoURL || rtdbProfile?.photoUrl,
      intent: effectiveIntent,
      phone: mergedPhone,
      providerType: mergedProviderType,
      plateNumber: mergedPlate,
      vehicleType: mergedVehicleType,
      onboardingCompleted: !needsOnboarding || previouslyOnboarded,
      rememberMe: true,
      acceptTerms: options.acceptTerms ?? true,
    });
    updatedRemembered = saved.activeAccount;

    // Fire-and-forget RTDB sync when user opted to remember login info
    syncRememberedProfileToRtdb(fbUser.uid, {
      email: user.email || fbUser.email || undefined,
      name: user.name || fbUser.displayName || undefined,
      photoUrl: user.photoUrl || user.avatarUrl || fbUser.photoURL || undefined,
      intent: effectiveIntent,
      phone: mergedPhone,
      providerType: mergedProviderType,
      plateNumber: mergedPlate,
      vehicleType: mergedVehicleType,
      onboardingCompleted: !needsOnboarding || previouslyOnboarded,
    }).catch(() => {});
  } else {
    saveRememberedUserRecord(user, { rememberMe: false });
  }

  return {
    success: true,
    user,
    needsOnboarding,
    isMasterAdmin: Boolean(data.isMasterAdmin),
    rememberedProfile: updatedRemembered,
  };
}

let inflightRestore: Promise<User | null> | null = null;

/**
 * Restore the server session silently from a persisted Firebase Auth user
 * (or a pending Google redirect login) whenever "Remember me" is enabled
 * and the user did not explicitly sign out.
 */
export async function attemptSilentFirebaseRestore(
  preferredIntent?: 'driver' | 'provider'
): Promise<User | null> {
  if (typeof window === 'undefined') return null;
  if (inflightRestore) return inflightRestore;

  inflightRestore = (async () => {
    try {
      const redirectCred = await consumeGoogleRedirectResult();
      if (redirectCred?.user) {
        const exchanged = await exchangeFirebaseUserForSession(redirectCred.user, {
          intent: preferredIntent,
          silentRestore: true,
        });
        return exchanged.success ? exchanged.user ?? null : null;
      }

      const remembered = getRememberedAuth();
      if (!remembered.rememberMe || remembered.explicitSignOut) {
        return null;
      }

      const fbUser = await waitForFirebaseAuthUser(1500);
      if (!fbUser) return null;

      const exchanged = await exchangeFirebaseUserForSession(fbUser, {
        intent: preferredIntent,
        silentRestore: true,
      });
      return exchanged.success ? exchanged.user ?? null : null;
    } catch {
      return null;
    } finally {
      inflightRestore = null;
    }
  })();

  return inflightRestore;
}

export function syncOnboardingToMemory(params: {
  user: User;
  uid?: string;
  intent: 'driver' | 'provider';
  phone?: string;
  providerType?: ProviderType;
  plateNumber?: string;
  vehicleType?: VehicleType;
  rememberMe: boolean;
}) {
  if (!params.rememberMe) return;
  const saved = updateRememberedProfile({
    name: params.user.name,
    email: params.user.email,
    phone: params.phone || params.user.phone,
    providerType: params.providerType || params.user.providerType,
    plateNumber: params.plateNumber || params.user.vehicles?.[0]?.plateNumber,
    vehicleType: params.vehicleType || params.user.vehicles?.[0]?.type,
    intent: params.intent,
    onboardingCompleted: true,
  });

  const targetUid = params.uid || saved.activeAccount?.uid;
  if (targetUid) {
    syncRememberedProfileToRtdb(targetUid, {
      email: params.user.email,
      name: params.user.name,
      photoUrl: params.user.photoUrl || params.user.avatarUrl,
      intent: params.intent,
      phone: params.phone || params.user.phone,
      providerType: params.providerType || params.user.providerType,
      plateNumber: params.plateNumber || params.user.vehicles?.[0]?.plateNumber,
      vehicleType: params.vehicleType || params.user.vehicles?.[0]?.type,
      onboardingCompleted: true,
    }).catch(() => {});
  }
}
