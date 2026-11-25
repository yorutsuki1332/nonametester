import firebase from 'firebase/compat/app';
import { db } from '@/lib/firebase';

const GUEST_KEY = 'villa_atelier_wishlist_guest';
export const WISHLIST_EVENT = 'villa-wishlist-updated';

export function readGuestWishlist() {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: string[]) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event(WISHLIST_EVENT));
}

export function toggleGuestWishlist(productId: string) {
  const ids = readGuestWishlist();
  const next = ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId];
  writeGuestWishlist(next);
  return !ids.includes(productId);
}

export async function mergeGuestWishlist(accountId: string) {
  const ids = readGuestWishlist();
  if (ids.length === 0) return;
  const batch = db.batch();
  ids.forEach((id) => {
    batch.set(
      db.collection('users').doc(accountId).collection('favorites').doc(id),
      { productId: id, createdAt: firebase.firestore.FieldValue.serverTimestamp() },
      { merge: true },
    );
  });
  await batch.commit();
  writeGuestWishlist([]);
}
