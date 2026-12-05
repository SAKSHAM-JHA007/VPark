'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { VParkLogo } from '@/components/VParkLogo';
import { ThemeToggle } from '@/components/nav/ThemeToggle';
import { consumeGoogleRedirectResult, signInWithGooglePopup, signOutFirebase } from '@/lib/firebase';
import { markExplicitSignOut, saveRememberedUserRecord } from '@/lib/rememberedAuth';
import { ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';
import { VGarageMark } from '@/components/BrandMarks';

// Admin access is granted only to Google accounts whose Firebase UID is on the
// server-side VPARK_ADMIN_FIREBASE_UIDS allowlist. There is no admin password.
export default function MasterAdminLoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifyAdminCredential = useCallback(
    async (fbUser: { uid: string; email: string | null; displayName: string | null; photoURL: string | null; getIdToken: (forceRefresh?: boolean) => Promise<string> }) => {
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
          intent: 'driver',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Google sign-in could not be verified.');
        return;
      }
      if (!data.isMasterAdmin) {
        // Not an administrator: do not leave a session behind from the admin page.
        markExplicitSignOut();
        await fetch('/api/auth/logout', { method: 'POST' });
        await signOutFirebase();
        setError('This Google account is not authorized for the admin console.');
        return;
      }
      saveRememberedUserRecord(data.user, { uid: fbUser.uid, onboardingCompleted: true });
      router.push('/driver/home?tab=admin');
    },
    [router]
  );

  useEffect(() => {
    consumeGoogleRedirectResult().then((cred) => {
      if (cred?.user) {
        setLoading(true);
        verifyAdminCredential(cred.user).finally(() => setLoading(false));
      }
    });
  }, [verifyAdminCredential]);

  const handleGoogleAdminSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithGooglePopup({ forceAccountSelect: true });
      await verifyAdminCredential(cred.user);
    } catch (err: any) {
      if (err?.code === 'auth/redirect-initiated' || err?.code === 'auth/cancelled-popup-request') {
        return;
      }
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Google sign-in window was closed.');
      } else {
        setError('Google sign-in is unavailable right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between font-sans">
      {/* Header */}
      <header className="vp-nav px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <VParkLogo className="h-7 w-auto" />
          <span className="text-xs font-medium text-ink-3 border-l border-hairline pl-3 py-0.5">
            Admin console
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <ThemeToggle />
          <Link
            href="/"
            className="flex items-center gap-1.5 vp-nav-control px-3 py-1.5 rounded-full text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Platform Home</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
        <div className="vp-card w-full max-w-md p-6 sm:p-8 shadow-raised space-y-6">
          <div className="space-y-2 text-center">
            <div className="vp-icon-tile w-12 h-12 rounded-control mx-auto">
              <VGarageMark className="w-8 h-8" />
            </div>
            <h1 className="vp-h2">Admin sign-in</h1>
            <p className="text-sm text-ink-2">
              Restricted access for authorised administrators.
            </p>
          </div>

          {error && (
            <div role="alert" className="vp-alert vp-alert-danger text-xs">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleAdminSignIn}
            disabled={loading}
            className="vp-btn vp-btn-primary w-full rounded-control"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Google identity…</span>
              </>
            ) : (
              <>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <p className="text-xs text-ink-3 text-center">
            Sign in with an authorised administrator Google account. Access is verified on the server.
          </p>

          <div className="pt-3 border-t border-hairline text-center">
            <Link href="/login" className="vp-link text-xs">
              Return to standard sign-in
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-hairline py-3 text-center text-xs text-ink-3">
        VPark · Admin access only
      </footer>
    </div>
  );
}
