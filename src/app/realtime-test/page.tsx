'use client';

import React, { useState } from 'react';
import { useRealtimeValue } from '@/components/hooks/useRealtimeValue';
import { getRealtimeDb, ref, set, signInWithGooglePopup, signOutFirebase, auth } from '@/lib/firebase';
import { Activity, ShieldCheck, User, Zap, RefreshCw, Send, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function RealtimeTestPage() {
  const [currentUser, setCurrentUser] = useState<any>(() => auth?.currentUser || null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [testInput, setTestInput] = useState('');
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  // Live real-time listener for test channel
  const { data: counter, loading: counterLoading, error: counterError } = useRealtimeValue<number>(
    'vpark_test/counter',
    0
  );
  const { data: lastPing, error: pingError } = useRealtimeValue<{ sender: string; text: string; time: string }>(
    'vpark_test/last_ping'
  );

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithGooglePopup();
      setCurrentUser(cred.user);
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setCurrentUser(null);
  };

  const handleIncrement = async () => {
    setActionStatus(null);
    try {
      const db = getRealtimeDb();
      if (!db) throw new Error('Realtime Database not initialized');
      const nextVal = (Number(counter) || 0) + 1;
      await set(ref(db, 'vpark_test/counter'), nextVal);
      setActionStatus('Counter updated in Firebase!');
    } catch (err: any) {
      setActionStatus(`Write error: ${err.message}`);
    }
  };

  const handleSendPing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testInput.trim()) return;
    setActionStatus(null);
    try {
      const db = getRealtimeDb();
      if (!db) throw new Error('Realtime Database not initialized');
      await set(ref(db, 'vpark_test/last_ping'), {
        sender: currentUser?.displayName || currentUser?.email || 'Anonymous Tester',
        text: testInput.trim(),
        time: new Date().toLocaleTimeString(),
      });
      setTestInput('');
      setActionStatus('Live message broadcasted to Firebase!');
    } catch (err: any) {
      setActionStatus(`Broadcast error: ${err.message}`);
    }
  };

  const hasPermissionError = counterError?.message?.includes('Permission denied') || pingError?.message?.includes('Permission denied');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070b12] text-slate-900 dark:text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Firebase Realtime & Auth Testbench</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Verify live authentication and real-time database two-way sync
              </p>
            </div>
          </div>
        </div>

        {/* Section 1: Authentication */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold">1. Google Authentication</h2>
            </div>
            {currentUser && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" /> Authenticated
              </span>
            )}
          </div>

          {currentUser ? (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="space-y-1">
                <p className="text-sm font-semibold">{currentUser.displayName || 'Google User'}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{currentUser.email}</p>
                <p className="text-[11px] text-slate-400 font-mono">UID: {currentUser.uid}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Click below to sign in using the configured Firebase Google Provider.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 active:scale-95 transition disabled:opacity-50 shadow-md shadow-blue-600/20"
              >
                {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                Sign in with Google
              </button>
              {authError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">{authError}</p>
              )}
            </div>
          )}
        </div>

        {/* Section 2: Realtime Sync */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold">2. Realtime Database Two-Way Sync</h2>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              Path: /vpark_test
            </span>
          </div>

          {hasPermissionError && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4" /> Firebase Realtime Database Security Rules Notice
              </div>
              <p>
                Firebase responded with <code>Permission denied</code>. In your Firebase Console, make sure your Realtime Database rules allow read/write:
              </p>
              <pre className="p-2 rounded bg-amber-100 dark:bg-amber-900/40 text-[11px] font-mono">
{`{
  "rules": {
    "vpark_test": {
      ".read": true,
      ".write": true
    }
  }
}`}
              </pre>
            </div>
          )}

          {/* Live Counter Display */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-3">
              <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">Live Counter</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold font-mono text-blue-600 dark:text-blue-400">
                  {counterLoading ? '...' : (counter ?? 0)}
                </span>
                <span className="text-xs text-slate-400">ticks</span>
              </div>
              <button
                type="button"
                onClick={handleIncrement}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition active:scale-95"
              >
                + Increment (Broadcast Live)
              </button>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-3">
              <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">Latest Ping</span>
              <div className="min-h-[50px]">
                {lastPing ? (
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">&ldquo;{lastPing.text}&rdquo;</p>
                    <p className="text-[11px] text-slate-500">
                      By {lastPing.sender} at {lastPing.time}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No message broadcasted yet.</p>
                )}
              </div>

              <form onSubmit={handleSendPing} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Type a test note..."
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white font-bold text-xs hover:bg-slate-700"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>

          {actionStatus && (
            <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
              ℹ {actionStatus}
            </p>
          )}

          {/* Test Instructions */}
          <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
            <p className="font-bold text-blue-700 dark:text-blue-300">💡 Two-Window Live Test:</p>
            <p>1. Open this page in two separate browser windows or tabs side-by-side.</p>
            <p>2. Click <strong>+ Increment</strong> in Window A — watch Window B update instantly in real time without refreshing!</p>
          </div>
        </div>

        {/* Back Link */}
        <div className="text-center">
          <a href="/" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
            &larr; Back to VPark Main Application
          </a>
        </div>
      </div>
    </div>
  );
}
