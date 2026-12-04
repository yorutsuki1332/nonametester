'use client';

import { auth } from '@/lib/firebase';
import { isAllowlistedEmail, parseAdminEmails } from '@/lib/admin-emails';

export function clientAdminAllowlist() {
  return parseAdminEmails(process.env.NEXT_PUBLIC_ADMIN_EMAILS);
}

export function isClientAdminEmail(email: string | null | undefined) {
  return isAllowlistedEmail(email, clientAdminAllowlist());
}

/** Authorization header for admin API routes (/api/admin/blob-upload, /api/blob/delete). */
export async function adminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('請先登入後台');
  if (!isClientAdminEmail(user.email)) throw new Error('此帳號沒有後台權限');
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}
