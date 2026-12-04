import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { db } from '@/lib/firebase';
import firebase from 'firebase/compat/app';
import { errorMessage } from '@/lib/errors';
import { clientIp, escapeHtml, rateLimit, requireFirebaseUser } from '@/lib/api-guard';

export async function POST(request: Request) {
  try {
    const limited = rateLimit(`send-code:${clientIp(request)}`, 5, 60_000);
    if (limited) return limited;

    const user = await requireFirebaseUser(request);
    if (!user.ok) {
      return NextResponse.json({ success: false, error: { message: user.error } }, { status: user.status });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: { message: '系統未設定 RESEND_API_KEY 環境變數。' } },
        { status: 500 },
      );
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const accountId = String(body.accountId || '').trim();
    const uid = String(body.uid || '').trim();

    if (!email || !accountId) {
      return NextResponse.json({ success: false, error: { message: '缺少信箱或帳戶 ID' } }, { status: 400 });
    }
    if (email !== user.email) {
      return NextResponse.json({ success: false, error: { message: '只能為目前登入信箱寄送驗證碼' } }, { status: 403 });
    }
    if (uid && uid !== user.uid) {
      return NextResponse.json({ success: false, error: { message: 'uid 與登入帳號不符' } }, { status: 403 });
    }

    const resend = new Resend(apiKey);
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const host = request.headers.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https';
    const verifyUrl = `${protocol}://${host}/verify?email=${encodeURIComponent(email)}&accountId=${encodeURIComponent(accountId)}&uid=${encodeURIComponent(uid || user.uid)}`;
    const safeAccountId = escapeHtml(accountId);

    const { data, error } = await resend.emails.send({
      from: 'LIGHTNING LIFESTYLE <onboarding@resend.dev>',
      to: [email],
      subject: '【LIGHTNING LIFESTYLE】您的帳號驗證信',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #ffffff; color: #111111; border: 1px solid #f0f0f0; border-radius: 12px;">
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 20px; color: #111111;">歡迎加入 LIGHTNING LIFESTYLE</h2>
          <p style="font-size: 14px; color: #555555; line-height: 1.6;">您好 <strong>${safeAccountId}</strong>，感謝您的註冊！請先登入剛建立的帳號，再完成驗證：</p>
          
          <div style="background-color: #fafafa; padding: 24px; border-radius: 8px; margin: 24px 0; text-align: center; border: 1px solid #f0f0f0;">
            <p style="font-size: 13px; color: #666666; margin-top: 0; margin-bottom: 12px;">方式一：在註冊頁面輸入 6 位數驗證碼</p>
            <div style="font-size: 32px; font-weight: 800; background-color: #FEF9C3; color: #111111 !important; padding: 14px 28px; display: inline-block; border-radius: 8px; letter-spacing: 8px; border: 1px solid #f0e9aa;">
              ${verificationCode}
            </div>
          </div>

          <p style="text-align: center; font-size: 13px; color: #999999; margin: 20px 0;">—— 或者 ——</p>

          <div style="text-align: center; margin: 24px 0;">
            <p style="font-size: 13px; color: #666666; margin-top: 0; margin-bottom: 12px;">方式二：登入後點擊下方按鈕，再到頁面輸入信中驗證碼</p>
            <a href="${verifyUrl}" style="background-color: #111111; color: #ffffff !important; padding: 14px 32px; text-decoration: none; border-radius: 8px; display: inline-block; font-size: 14px; font-weight: 600;">
              前往驗證頁面
            </a>
          </div>

          <p style="font-size: 12px; color: #aaaaaa; margin-top: 32px; border-top: 1px solid #eeeeee; padding-top: 20px; text-align: center;">
            如果這不是您的本人操作，請忽略此郵件。
          </p>
        </div>
      `,
    });

    if (error) {
      return NextResponse.json({ success: false, error }, { status: 400 });
    }

    await db.collection('verifications').doc(email).set({
      code: verificationCode,
      accountId,
      uid: uid || user.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      verified: false,
    });

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return NextResponse.json({ success: false, error: { message: errorMessage(err) } }, { status: 500 });
  }
}
