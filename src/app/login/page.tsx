'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthModal';
import { PublicHeader } from '@/components/nav/PublicHeader';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { attemptSilentFirebaseRestore } from '@/lib/clientAuthSync';
import { signOutFirebase } from '@/lib/firebase';
import { markExplicitSignOut } from '@/lib/rememberedAuth';
import { User } from '@/types';
import { ArrowLeft, ArrowRight, LogOut } from 'lucide-react';
import { VGarageMark } from '@/components/BrandMarks';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [intent, setIntent] = useState<'driver' | 'provider'>('driver');
  const [existingUser, setExistingUser] = useState<User | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const intentParam = sp.get('intent');
    if (intentParam === 'provider' || intentParam === 'driver') {
      setIntent(intentParam);
    }

    let mounted = true;
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then(async (data) => {
        if (!mounted) return;
        if (data.success && data.user) {
          setExistingUser(data.user);
        } else {
          const restored = await attemptSilentFirebaseRestore(
            intentParam === 'provider' ? 'provider' : undefined
          );
          if (mounted && restored) setExistingUser(restored);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleAuthenticated = (user: User) => {
    if (user.activeRole === 'ADMIN') {
      router.push('/driver/home?tab=admin');
      return;
    }
    if (user.activeRole === 'PROVIDER') {
      router.push('/owner/dashboard');
      return;
    }
    router.push('/driver/home');
  };

  const handleSwitchAccount = async () => {
    markExplicitSignOut();
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    await signOutFirebase();
    setExistingUser(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <PublicHeader signedIn={Boolean(existingUser)} />

      <main id="main-content" className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md space-y-6">
          <Link href="/driver/home" className="vp-btn vp-btn-ghost vp-btn-sm -ml-3">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('login.back')}
          </Link>
          <div className="space-y-2 animate-fade-up">
            <p className="vp-eyebrow">{t('login.eyebrow')}</p>
            <h1 className="vp-h1 text-[1.75rem] sm:text-[2rem]">{t('login.title')}</h1>
            <p className="text-sm text-ink-2">{t('login.body')}</p>
          </div>

          {existingUser ? (
            <div className="vp-card p-5 sm:p-6 space-y-4 animate-fade-up">
              <div className="flex items-center gap-3">
                {existingUser.photoUrl || existingUser.avatarUrl ? (
                  <img
                    src={existingUser.photoUrl || existingUser.avatarUrl}
                    alt={existingUser.name || existingUser.email || 'Account'}
                    className="h-11 w-11 rounded-full object-cover border border-hairline"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="vp-icon-tile h-11 w-11 rounded-full">
                    <VGarageMark className="h-7 w-7" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-ink-3">{t('auth.remembered')}</p>
                  <p className="truncate text-base font-semibold text-ink">{existingUser.name}</p>
                  {existingUser.email && (
                    <p className="truncate text-xs text-ink-2">{existingUser.email}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleAuthenticated(existingUser)}
                className="vp-btn vp-btn-primary w-full rounded-control"
              >
                <span>{t('nav.dashboard')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="vp-btn vp-btn-secondary w-full rounded-control"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t('auth.switchAccount')}</span>
              </button>
            </div>
          ) : (
            <div className="vp-card p-5 sm:p-6 animate-fade-up [animation-delay:90ms]">
              <AuthPanel embedded initialIntent={intent} onAuthenticated={handleAuthenticated} />
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
