import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { clientIp, escapeHtml, rateLimit, requireFirebaseUser } from '@/lib/api-guard';
import { errorMessage } from '@/lib/errors';

export async function POST(request: Request) {
  try {
    const limited = rateLimit(`send-welcome:${clientIp(request)}`, 5, 60_000);
    if (limited) return limited;

    const user = await requireFirebaseUser(request);
    if (!user.ok) {
      return NextResponse.json({ success: false, error: { message: user.error } }, { status: user.status });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ success: false, error: { message: '系統未設定 RESEND_API_KEY' } }, { status: 500 });
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const accountId = String(body.accountId || '').trim();
    if (!email || !accountId) {
      return NextResponse.json({ success: false, error: { message: '缺少信箱或帳戶 ID' } }, { status: 400 });
    }
    if (email !== user.email) {
      return NextResponse.json({ success: false, error: { message: '只能寄給目前登入信箱' } }, { status: 403 });
    }

    const resend = new Resend(apiKey);
    const safeAccountId = escapeHtml(accountId);
    const safeEmail = escapeHtml(email);

    const data = await resend.emails.send({
      from: 'LIGHTNING LIFESTYLE <onboarding@resend.dev>',
      to: [email],
      subject: '【LIGHTNING】歡迎加入會員！註冊成功通知',
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #111; border-bottom: 2px solid #FEF9C3; padding-bottom: 10px;">LIGHTNING LIFESTYLE</h2>
          <p>親愛的 <strong>${safeAccountId}</strong> 會員您好，</p>
          <p>感謝您註冊成為 LIGHTNING LIFESTYLE 的會員！您的帳戶已經成功建立。</p>
          <div style="background: #fafafa; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>會員帳戶 ID：</strong> ${safeAccountId}</p>
            <p style="margin: 5px 0;"><strong>綁定電子郵件：</strong> ${safeEmail}</p>
          </div>
          <p>現在您可以隨時登入會員中心，查看訂單記錄、追蹤物流進度或領取專屬優惠券！</p>
          <p style="margin-top: 30px; font-size: 12px; color: #888;">此為系統自動發送信件，請勿直接回覆。</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    console.error('發送註冊歡迎信失敗:', error);
    return NextResponse.json({ success: false, error: { message: errorMessage(error) } }, { status: 500 });
  }
}
