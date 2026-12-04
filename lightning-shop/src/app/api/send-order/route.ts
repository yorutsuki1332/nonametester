import { NextResponse } from 'next/server';
import { sendOrderMail } from '@/lib/email';
import { clientIp, rateLimit, requireAdmin } from '@/lib/api-guard';

export async function POST(request: Request) {
  const limited = rateLimit(`send-order:${clientIp(request)}`, 20, 60_000);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: '無法讀取信件內容' }, { status: 400 });
  }

  // Shipped notices are admin-only; checkout confirmation stays open but rate-limited.
  if (body.kind === 'shipped') {
    const admin = await requireAdmin(request);
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }
  }

  const result = await sendOrderMail(body);
  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: result.status });
  }
  return NextResponse.json({ success: true });
}
