'use client';

import { useEffect, useState } from 'react';
import { getRealtimeDb, ref, onValue, off } from '@/lib/firebase';

export function useRealtimeValue<T = any>(path: string, initialValue?: T) {
  const [data, setData] = useState<T | undefined>(initialValue);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const db = getRealtimeDb();
      if (!db) {
        setLoading(false);
        return;
      }
      const dbRef = ref(db, path);
      const unsubscribe = onValue(
        dbRef,
        (snapshot) => {
          setData(snapshot.val());
          setLoading(false);
        },
        (err) => {
          setError(err);
          setLoading(false);
        }
      );

      return () => {
        off(dbRef);
      };
    } catch (e: any) {
      setError(e);
      setLoading(false);
    }
  }, [path]);

  return { data, loading, error };
}
