'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import firebase from 'firebase/compat/app';
import { db } from '@/lib/firebase';
import { errorMessage } from '@/lib/errors';
import { instagramHref, whatsappHref } from '@/lib/support';

const QUESTION = '請問這款現貨嗎？';

export default function SupportDock() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(QUESTION);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (pathname.startsWith('/admin')) return null;

  const whatsapp = whatsappHref(message.trim() || QUESTION);
  const instagram = instagramHref();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('請留下可以回信的電郵。');
      return;
    }
    if (trimmedMessage.length < 4) {
      setError('請寫下想問的事。');
      return;
    }
    setSending(true);
    setError('');
    try {
      await db.collection('inquiries').add({
        name: '快速客服',
        email: trimmedEmail,
        topic: '現貨查詢',
        message: `${trimmedMessage}\n頁面：${pathname}`,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      setSent(true);
    } catch (caught) {
      setError(`沒有送出：${errorMessage(caught)}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-1400 flex flex-col items-end gap-2">
      {open && (
        <section className="max-h-[min(70dvh,28rem)] w-[min(100vw-2rem,20rem)] overflow-y-auto rounded-2xl border border-[#EBE5DF] bg-white p-4 shadow-lg" aria-label="快速客服">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-[16px] text-[#382E2B]">下單前想先問？</h2>
              <p className="mt-1 text-[12px] leading-relaxed text-[#7A6E65]">例如現貨、尺寸或顏色。短句就夠。</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="cursor-pointer text-[20px] text-[#7A6E65]" aria-label="關閉客服">×</button>
          </div>
          <div className="mb-3 flex flex-col gap-2">
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noreferrer" className="rounded-full bg-[#382E2B] px-4 py-2 text-center text-[13px] font-semibold text-white no-underline">
                WhatsApp 詢問
              </a>
            )}
            {instagram && (
              <a href={instagram} target="_blank" rel="noreferrer" className="rounded-full border border-[#EBE5DF] px-4 py-2 text-center text-[13px] font-semibold text-[#382E2B] no-underline">
                Instagram 私訊
              </a>
            )}
          </div>
          {sent ? (
            <p className="rounded-xl bg-[#F4F0EA] px-3 py-2 text-[13px] text-[#382E2B]" role="status">已收到，我們會寄回這個電郵。</p>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-2">
              <label className="text-[12px] text-[#7A6E65]" htmlFor="dock-message">問題</label>
              <textarea id="dock-message" value={message} onChange={(event) => setMessage(event.target.value)} rows={3} className="resize-none rounded-lg border border-[#EBE5DF] p-2 text-[13px] outline-none focus:border-[#B35B48]" />
              <label className="text-[12px] text-[#7A6E65]" htmlFor="dock-email">電郵</label>
              <input id="dock-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="example@email.com" className="rounded-lg border border-[#EBE5DF] p-2 text-[13px] outline-none focus:border-[#B35B48]" />
              {error ? <p className="text-[12px] text-[#B35B48]" role="alert">{error}</p> : null}
              <button type="submit" disabled={sending} className="cursor-pointer rounded-full bg-[#B35B48] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60">
                {sending ? '送出中...' : '送出問題'}
              </button>
              <Link href="/contact" className="text-center text-[12px] text-[#7A6E65] no-underline hover:text-[#B35B48]">寫較長的訊息</Link>
            </form>
          )}
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="cursor-pointer rounded-full bg-[#B35B48] px-4 py-3 text-[13px] font-semibold text-white shadow-md"
        aria-expanded={open}
      >
        問客服
      </button>
    </div>
  );
}
