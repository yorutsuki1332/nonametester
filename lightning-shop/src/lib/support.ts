export const WHATSAPP_NUMBER = '';
export const INSTAGRAM_URL = '';

export function whatsappHref(message: string) {
  const digits = WHATSAPP_NUMBER.replace(/\D/g, '');
  if (digits.length < 8) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function instagramHref() {
  if (!/^https:\/\/(www\.)?instagram\.com\//.test(INSTAGRAM_URL)) return '';
  return INSTAGRAM_URL;
}
