import { NextResponse } from 'next/server';
import { requireAdmin, type AdminAuthResult } from '@/lib/require-admin';
import { verifyFirebaseIdToken } from '@/lib/firebase-id-token';

export { requireAdmin };

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Fixed-window rate limit. Returns a Response when blocked. */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): NextResponse | null {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  if (current.count >= limit) {
    return NextResponse.json(
      { success: false, error: { message: '請求過於頻繁，請稍後再試。' } },
      { status: 429 },
    );
  }
  current.count += 1;
  return null;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function requireFirebaseUser(request: Request): Promise<
  | { ok: true; email: string; uid: string }
  | { ok: false; status: number; error: string }
> {
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: '請先登入' };
  }
  try {
    const payload = await verifyFirebaseIdToken(match[1]);
    const email = String(payload.email || '').trim().toLowerCase();
    const uid = String(payload.sub || payload.user_id || '');
    if (!email || !uid) {
      return { ok: false, status: 401, error: '登入無效' };
    }
    return { ok: true, email, uid };
  } catch {
    return { ok: false, status: 401, error: '登入已失效' };
  }
}

export async function requireAdminOrFail(request: Request): Promise<AdminAuthResult> {
  return requireAdmin(request);
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export { escapeHtml };
