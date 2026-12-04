'use client';

import { FormEvent, useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import firebase from 'firebase/compat/app';
import Link from 'next/link';
import { errorMessage } from '@/lib/errors';
import SiteFooter from '@/components/SiteFooter';

function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const email = (searchParams.get('email') || '').trim().toLowerCase();
  const urlCode = (searchParams.get('code') || '').trim();
  const urlAccountId = searchParams.get('accountId');
  const urlUid = searchParams.get('uid');

  const [status, setStatus] = useState<'auth' | 'form' | 'loading' | 'success' | 'error'>('auth');
  const [message, setMessage] = useState('正在確認登入狀態…');
  const [codeInput, setCodeInput] = useState(urlCode);
  const [authEmail, setAuthEmail] = useState<string | null>(null);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      if (!user?.email) {
        setAuthEmail(null);
        setStatus('error');
        setMessage('請先用註冊信箱登入剛建立的帳號，再開啟此驗證頁面或在註冊流程輸入驗證碼。');
        return;
      }
      const signedEmail = user.email.trim().toLowerCase();
      setAuthEmail(signedEmail);
      if (email && signedEmail !== email) {
        setStatus('error');
        setMessage(`目前登入為 ${signedEmail}，與驗證信箱不符。請改用正確帳號登入。`);
        return;
      }
      setStatus('form');
      setMessage('請輸入郵件中的 6 位數驗證碼。');
    });
    return () => unsub();
  }, [email]);

  const completeVerify = async (code: string) => {
    const targetEmail = (email || authEmail || '').trim().toLowerCase();
    if (!targetEmail) {
      setStatus('error');
      setMessage('缺少信箱參數。');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setStatus('error');
      setMessage('驗證碼須為 6 位數字。');
      return;
    }

    setStatus('loading');
    setMessage('正在驗證您的電子郵件...');

    try {
      const docRef = db.collection('verifications').doc(targetEmail);
      const docSnap = await docRef.get();

      if (!docSnap.exists) {
        setStatus('error');
        setMessage('找不到驗證紀錄或驗證碼已過期。');
        return;
      }

      const verificationData = docSnap.data();
      const serverCode = verificationData?.code;
      const finalAccountId = verificationData?.accountId || urlAccountId || `${targetEmail.split('@')[0]}_user`;
      const finalUid = verificationData?.uid || urlUid || auth.currentUser?.uid || '';

      if (serverCode !== code) {
        setStatus('error');
        setMessage('❌ 驗證碼不正確或已失效。');
        return;
      }

      const userDocRef = db.collection('users').doc(finalAccountId);
      const userDocSnap = await userDocRef.get();

      if (!userDocSnap.exists) {
        await userDocRef.set({
          accountId: finalAccountId,
          email: targetEmail,
          uid: finalUid,
          storeCredit: 0,
          isDeleted: false,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
      }

      await docRef.delete();

      setStatus('success');
      setMessage(`✨ 電子郵件驗證成功！會員帳號 (${finalAccountId}) 已建立，您現在可以回到首頁繼續購物。`);
    } catch (err: unknown) {
      setStatus('error');
      setMessage('驗證過程發生錯誤：' + errorMessage(err));
    }
  };

  useEffect(() => {
    if (status === 'form' && urlCode && /^\d{6}$/.test(urlCode)) {
      void completeVerify(urlCode);
    }
    // Intentionally only auto-run when arriving with a legacy ?code= link while signed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, urlCode]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void completeVerify(codeInput.trim());
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col">
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#f0f0f0] max-w-md w-full text-center">
          <h1 className="text-xl font-bold mb-4 uppercase tracking-wider">LIGHTNING LIFESTYLE</h1>
          <div className="my-6">
            {(status === 'auth' || status === 'loading') && <p className="text-stone-600">{message}</p>}
            {status === 'form' && (
              <form onSubmit={onSubmit} className="space-y-4 text-left">
                <p className="text-sm text-stone-600 text-center">{message}</p>
                <label className="block text-sm">
                  驗證碼
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    inputMode="numeric"
                    maxLength={6}
                    className="mt-1 w-full rounded-lg border border-[#EBE5DF] px-3 py-2 tracking-[0.3em] text-center text-lg"
                    placeholder="6 位數字"
                    required
                  />
                </label>
                <button
                  type="submit"
                  className="w-full bg-[#111] text-white py-3 rounded-lg font-medium hover:bg-[#333] transition cursor-pointer"
                >
                  確認驗證
                </button>
              </form>
            )}
            {status === 'success' && (
              <div className="space-y-4">
                <div className="text-4xl">🎉</div>
                <p className="text-emerald-600 font-medium">{message}</p>
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="w-full bg-[#111] text-white py-3 rounded-lg font-medium hover:bg-[#333] transition cursor-pointer"
                >
                  前往首頁
                </button>
              </div>
            )}
            {status === 'error' && (
              <div className="space-y-4">
                <div className="text-4xl">⚠️</div>
                <p className="text-red-500 font-medium">{message}</p>
                <Link href="/" className="inline-block text-sm text-stone-500 underline">
                  返回首頁
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="text-center p-10">讀取中...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
