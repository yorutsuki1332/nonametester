import { auth } from '@/lib/firebase';

interface CartLine {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export function addToCartLine(item: { id: string; name: string; price: number }, quantity = 1) {
  const uid = auth.currentUser?.uid;
  const key = uid ? `villa_atelier_cart_${uid}` : 'villa_atelier_cart_guest';
  let cart: CartLine[] = [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(parsed)) cart = parsed as CartLine[];
  } catch {
    cart = [];
  }
  const existing = cart.find((line) => line.id === item.id);
  if (existing) existing.quantity = Math.min(99, Number(existing.quantity) + quantity);
  else cart.push({ id: item.id, name: item.name, price: Number(item.price), quantity });
  localStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new Event('villa-cart-updated'));
}
