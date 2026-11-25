'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import firebase from 'firebase/compat/app';
import { auth, db } from '@/lib/firebase';
import { mergeGuestWishlist, readGuestWishlist, toggleGuestWishlist, WISHLIST_EVENT } from '@/lib/wishlist';

interface WishlistValue {
  saved: Record<string, boolean>;
  toggle: (productId: string) => Promise<boolean>;
}

const WishlistContext = createContext<WishlistValue>({
  saved: {},
  toggle: async () => false,
});

export function useWishlist() {
  return useContext(WishlistContext);
}

export default function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [accountId, setAccountId] = useState('');
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return auth.onAuthStateChanged(async (user) => {
      if (!user) {
        setAccountId('');
        return;
      }
      try {
        const snapshot = await db.collection('users').where('uid', '==', user.uid).get();
        const active = snapshot.docs.find((doc) => !doc.data()?.isDeleted);
        const nextId = active?.id || '';
        if (nextId) await mergeGuestWishlist(nextId);
        setAccountId(nextId);
      } catch {
        setAccountId('');
      }
    });
  }, []);

  useEffect(() => {
    if (!accountId) {
      const sync = () => {
        const next: Record<string, boolean> = {};
        readGuestWishlist().forEach((id) => {
          next[id] = true;
        });
        setSaved(next);
      };
      sync();
      window.addEventListener(WISHLIST_EVENT, sync);
      return () => window.removeEventListener(WISHLIST_EVENT, sync);
    }
    return db.collection('users').doc(accountId).collection('favorites').onSnapshot((snapshot) => {
      const next: Record<string, boolean> = {};
      snapshot.forEach((doc) => {
        next[doc.id] = true;
      });
      setSaved(next);
    });
  }, [accountId]);

  const toggle = async (productId: string) => {
    if (!accountId) return toggleGuestWishlist(productId);
    const ref = db.collection('users').doc(accountId).collection('favorites').doc(productId);
    const doc = await ref.get();
    if (doc.exists) {
      await ref.delete();
      return false;
    }
    await ref.set({
      productId,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    return true;
  };

  return <WishlistContext.Provider value={{ saved, toggle }}>{children}</WishlistContext.Provider>;
}
