import { isAllowlistedEmail, parseAdminEmails } from '@/lib/admin-emails';
import { verifyFirebaseIdToken } from '@/lib/firebase-id-token';

export type AdminAuthOk = { ok: true; email: string; uid: string };
export type AdminAuthFail = { ok: false; status: number; error: string };
export type AdminAuthResult = AdminAuthOk | AdminAuthFail;

function adminAllowlist() {
  return parseAdminEmails(process.env.ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAILS);
}

export async function requireAdmin(request: Request): Promise<AdminAuthResult> {
  const allowlist = adminAllowlist();
  if (allowlist.length === 0) {
    return { ok: false, status: 503, error: '伺服器未設定 ADMIN_EMAILS' };
  }

  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: '請先以管理員身分登入' };
  }

  try {
    const payload = await verifyFirebaseIdToken(match[1]);
    const email = String(payload.email || '').trim().toLowerCase();
    const uid = String(payload.sub || payload.user_id || '');
    if (!email || !isAllowlistedEmail(email, allowlist)) {
      return { ok: false, status: 403, error: '此帳號沒有後台權限' };
    }
    return { ok: true, email, uid };
  } catch {
    return { ok: false, status: 401, error: '登入已失效，請重新登入' };
  }
}
