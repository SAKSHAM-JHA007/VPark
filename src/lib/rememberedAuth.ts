import type { ProviderType, User, VehicleType } from '@/types';

export const REMEMBERED_AUTH_STORAGE_KEY = 'vpark_remembered_auth_v1';
const LEGACY_EMAIL_KEY = 'vpark_remembered_email';
const LEGACY_NAME_KEY = 'vpark_remembered_name';
const LEGACY_ID_KEY = 'vpark_remembered_id';
const MAX_RECENT_ACCOUNTS = 5;

export interface RememberedAccountSummary {
  uid?: string;
  email: string;
  name?: string;
  photoUrl?: string;
  intent: 'driver' | 'provider';
  phone?: string;
  providerType?: ProviderType;
  plateNumber?: string;
  vehicleType?: VehicleType;
  onboardingCompleted?: boolean;
  lastLoginAt: string;
}

export interface RememberedAuthState {
  version: 1;
  rememberMe: boolean;
  explicitSignOut: boolean;
  acceptTerms: boolean;
  activeAccount: RememberedAccountSummary | null;
  recentAccounts: RememberedAccountSummary[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emptyState(rememberMe = true, acceptTerms = true): RememberedAuthState {
  return {
    version: 1,
    rememberMe,
    explicitSignOut: false,
    acceptTerms,
    activeAccount: null,
    recentAccounts: [],
  };
}

function normalizeEmail(email: string | undefined | null): string {
  return (email || '').trim().toLowerCase();
}

export function getRememberedAuth(storage: StorageLike | null = defaultStorage()): RememberedAuthState {
  if (!storage) return emptyState();
  try {
    const raw = storage.getItem(REMEMBERED_AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RememberedAuthState>;
      const recent = Array.isArray(parsed.recentAccounts)
        ? parsed.recentAccounts.filter((a) => a && typeof a.email === 'string' && a.email.includes('@'))
        : [];
      return {
        version: 1,
        rememberMe: parsed.rememberMe !== false,
        explicitSignOut: Boolean(parsed.explicitSignOut),
        acceptTerms: parsed.acceptTerms !== false,
        activeAccount:
          parsed.activeAccount && typeof parsed.activeAccount.email === 'string'
            ? parsed.activeAccount
            : null,
        recentAccounts: recent.slice(0, MAX_RECENT_ACCOUNTS),
      };
    }

    // Migrate legacy remembered email/name keys if present
    const legacyEmail = normalizeEmail(storage.getItem(LEGACY_EMAIL_KEY));
    if (legacyEmail && legacyEmail.includes('@')) {
      const legacyName = storage.getItem(LEGACY_NAME_KEY) || undefined;
      const migratedAccount: RememberedAccountSummary = {
        email: legacyEmail,
        name: legacyName,
        intent: 'driver',
        lastLoginAt: new Date().toISOString(),
      };
      const state: RememberedAuthState = {
        version: 1,
        rememberMe: true,
        explicitSignOut: false,
        acceptTerms: true,
        activeAccount: migratedAccount,
        recentAccounts: [migratedAccount],
      };
      writeRememberedAuth(state, storage);
      return state;
    }
  } catch {
    // Ignore malformed storage or private mode restrictions
  }
  return emptyState();
}

function writeRememberedAuth(state: RememberedAuthState, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(REMEMBERED_AUTH_STORAGE_KEY, JSON.stringify(state));
    if (state.rememberMe && state.activeAccount?.email) {
      storage.setItem(LEGACY_EMAIL_KEY, state.activeAccount.email);
      if (state.activeAccount.name) {
        storage.setItem(LEGACY_NAME_KEY, state.activeAccount.name);
      } else {
        storage.removeItem(LEGACY_NAME_KEY);
      }
    } else {
      storage.removeItem(LEGACY_EMAIL_KEY);
      storage.removeItem(LEGACY_NAME_KEY);
      storage.removeItem(LEGACY_ID_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function upsertRecentAccount(
  existing: RememberedAccountSummary[],
  account: RememberedAccountSummary
): RememberedAccountSummary[] {
  const email = normalizeEmail(account.email);
  const filtered = existing.filter((item) => normalizeEmail(item.email) !== email);
  return [account, ...filtered].slice(0, MAX_RECENT_ACCOUNTS);
}

export function setRememberPreference(
  rememberMe: boolean,
  acceptTerms?: boolean,
  storage: StorageLike | null = defaultStorage()
): RememberedAuthState {
  const current = getRememberedAuth(storage);
  const next: RememberedAuthState = {
    ...current,
    rememberMe,
    acceptTerms: typeof acceptTerms === 'boolean' ? acceptTerms : current.acceptTerms,
    activeAccount: rememberMe ? current.activeAccount : null,
    recentAccounts: rememberMe ? current.recentAccounts : [],
  };
  writeRememberedAuth(next, storage);
  return next;
}

export function saveRememberedLogin(
  input: {
    uid?: string;
    email: string;
    name?: string;
    photoUrl?: string;
    intent?: 'driver' | 'provider';
    phone?: string;
    providerType?: ProviderType;
    plateNumber?: string;
    vehicleType?: VehicleType;
    onboardingCompleted?: boolean;
    rememberMe?: boolean;
    acceptTerms?: boolean;
  },
  storage: StorageLike | null = defaultStorage()
): RememberedAuthState {
  const current = getRememberedAuth(storage);
  const rememberMe = typeof input.rememberMe === 'boolean' ? input.rememberMe : current.rememberMe;
  const acceptTerms = typeof input.acceptTerms === 'boolean' ? input.acceptTerms : current.acceptTerms;

  if (!rememberMe) {
    const cleared = emptyState(false, acceptTerms);
    writeRememberedAuth(cleared, storage);
    return cleared;
  }

  const cleanEmail = normalizeEmail(input.email);
  if (!cleanEmail) return current;

  const prevMatch =
    (current.activeAccount && normalizeEmail(current.activeAccount.email) === cleanEmail
      ? current.activeAccount
      : current.recentAccounts.find((a) => normalizeEmail(a.email) === cleanEmail)) || null;

  const merged: RememberedAccountSummary = {
    uid: input.uid || prevMatch?.uid,
    email: cleanEmail,
    name: input.name || prevMatch?.name,
    photoUrl: input.photoUrl || prevMatch?.photoUrl,
    intent: input.intent || prevMatch?.intent || 'driver',
    phone: input.phone || prevMatch?.phone,
    providerType: input.providerType || prevMatch?.providerType,
    plateNumber: input.plateNumber || prevMatch?.plateNumber,
    vehicleType: input.vehicleType || prevMatch?.vehicleType,
    onboardingCompleted: input.onboardingCompleted ?? prevMatch?.onboardingCompleted,
    lastLoginAt: new Date().toISOString(),
  };

  const next: RememberedAuthState = {
    version: 1,
    rememberMe: true,
    explicitSignOut: false,
    acceptTerms,
    activeAccount: merged,
    recentAccounts: upsertRecentAccount(current.recentAccounts, merged),
  };
  writeRememberedAuth(next, storage);
  return next;
}

export function saveRememberedUserRecord(
  user: User,
  extra?: {
    uid?: string;
    intent?: 'driver' | 'provider';
    onboardingCompleted?: boolean;
    rememberMe?: boolean;
  },
  storage: StorageLike | null = defaultStorage()
): RememberedAuthState {
  const defaultVehicle = user.vehicles?.[0];
  const derivedIntent =
    extra?.intent || (user.activeRole === 'PROVIDER' ? 'provider' : 'driver');
  return saveRememberedLogin(
    {
      uid: extra?.uid,
      email: user.email || '',
      name: user.name,
      photoUrl: user.photoUrl || user.avatarUrl,
      intent: derivedIntent,
      phone: user.phone || undefined,
      providerType: user.providerType,
      plateNumber: defaultVehicle?.plateNumber,
      vehicleType: defaultVehicle?.type,
      onboardingCompleted:
        extra?.onboardingCompleted ??
        Boolean(user.phone || user.providerType || (user.vehicles && user.vehicles.length > 0) || user.roles.includes('ADMIN')),
      rememberMe: extra?.rememberMe,
    },
    storage
  );
}

export function updateRememberedProfile(
  patch: Partial<Omit<RememberedAccountSummary, 'email'>> & { email?: string },
  storage: StorageLike | null = defaultStorage()
): RememberedAuthState {
  const current = getRememberedAuth(storage);
  if (!current.rememberMe || !current.activeAccount) return current;

  const updated: RememberedAccountSummary = {
    ...current.activeAccount,
    ...patch,
    email: patch.email ? normalizeEmail(patch.email) : current.activeAccount.email,
    lastLoginAt: new Date().toISOString(),
  };
  const next: RememberedAuthState = {
    ...current,
    activeAccount: updated,
    recentAccounts: upsertRecentAccount(current.recentAccounts, updated),
  };
  writeRememberedAuth(next, storage);
  return next;
}

/**
 * Mark that the user intentionally signed out so silent auto-login does not
 * log them straight back in on the next page load, while keeping their
 * remembered email hint if "Remember me" was selected.
 */
export function markExplicitSignOut(storage: StorageLike | null = defaultStorage()): RememberedAuthState {
  const current = getRememberedAuth(storage);
  const next: RememberedAuthState = {
    ...current,
    explicitSignOut: true,
  };
  writeRememberedAuth(next, storage);
  return next;
}

/** Forget one remembered account (or the currently active remembered account). */
export function forgetRememberedAccount(
  emailToForget?: string,
  storage: StorageLike | null = defaultStorage()
): RememberedAuthState {
  const current = getRememberedAuth(storage);
  const target = normalizeEmail(emailToForget || current.activeAccount?.email);
  const remaining = target
    ? current.recentAccounts.filter((a) => normalizeEmail(a.email) !== target)
    : [];
  const nextActive =
    emailToForget && current.activeAccount && normalizeEmail(current.activeAccount.email) !== target
      ? current.activeAccount
      : remaining[0] || null;

  const next: RememberedAuthState = {
    ...current,
    explicitSignOut: true,
    activeAccount: nextActive,
    recentAccounts: remaining,
  };
  writeRememberedAuth(next, storage);
  return next;
}

export function clearAllRememberedAuth(storage: StorageLike | null = defaultStorage()): void {
  const cleared = emptyState(true, true);
  writeRememberedAuth(cleared, storage);
}
