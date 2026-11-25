'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import ColorSwatches from '@/components/ColorSwatches';
import { useWishlist } from '@/components/WishlistProvider';
import { addToCartLine } from '@/lib/cart-store';
import type { CatalogColor, CatalogItem } from '@/lib/catalog';
import { previewLines } from '@/lib/product-guide';
import { hotStockLabel } from '@/lib/stock-hint';

export interface CardProduct extends CatalogItem {
  id: string;
  name: string;
  price: number;
  category: string;
  stock?: number | null;
  images?: string[];
  description?: string;
  colors?: CatalogColor[];
}

const CATEGORY_MARK: Record<string, string> = {
  BAGS: '👜',
  ACCESSORY: '💍',
  'DAILY WEAR': '👕',
};

function cleanImages(images?: string[]) {
  return (images || []).filter((item) => item && item.trim());
}

export default function ProductCard({
  product,
  products,
  eager = false,
}: {
  product: CardProduct;
  products: CatalogItem[];
  eager?: boolean;
}) {
  const images = cleanImages(product.images);
  const [hovering, setHovering] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => setMounted(true), []);
  const { saved, toggle } = useWishlist();
  const savedNow = !!saved[product.id];
  const stockLabel = hotStockLabel(product.tag, product.stock);
  const soldOut = stockLabel === '已售完';

  const remember = async () => {
    const added = await toggle(product.id);
    setNote(added ? '已放入心願單' : '已從心願單移除');
    window.setTimeout(() => setNote(''), 1800);
  };

  const showAlternate = () => setHovering(true);
  const hideAlternate = () => setHovering(false);

  const add = (quantity = 1) => {
    if (soldOut) return;
    addToCartLine({ id: product.id, name: product.name, price: Number(product.price) }, quantity);
    setNote(`已將「${product.name}」放入購物車`);
    window.setTimeout(() => setNote(''), 1800);
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-[#EBE5DF] bg-white shadow-xs transition duration-400 hover:-translate-y-1.5">
      {product.tag && (
        <div className="absolute top-3.75 left-3.75 z-10 rounded bg-[#B35B48] px-2.5 py-1 text-[10px] font-semibold text-white">
          {product.tag}
        </div>
      )}
      <button
        type="button"
        onClick={remember}
        aria-pressed={savedNow}
        aria-label={savedNow ? '從心願單移除' : '加入心願單'}
        className="absolute top-3.75 right-3.75 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-xs"
      >
        <span className={`text-[16px] ${savedNow ? 'text-[#B35B48]' : 'text-stone-300'}`}>{savedNow ? '♥' : '♡'}</span>
      </button>

      <div
        className="relative h-64 overflow-hidden bg-[#F4F0EA] sm:h-85"
        onMouseEnter={showAlternate}
        onMouseLeave={hideAlternate}
      >
        <Link href={`/product/${product.id}`} className="relative block h-full w-full text-inherit no-underline">
          {images.length > 0 ? (
            <>
              <Image src={images[0]} alt={product.name} fill sizes="(max-width: 768px) 100vw, 300px" className="object-cover" priority={eager} loading={eager ? 'eager' : 'lazy'} />
              {images[1] && (
                <Image
                  src={images[1]}
                  alt={`${product.name}的另一面`}
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className={`object-cover transition-opacity duration-300 ${hovering ? 'opacity-100' : 'opacity-0'}`}
                />
              )}
            </>
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <span className="text-[28px]">{CATEGORY_MARK[product.category] || '✨'}</span>
              <span className="text-[13px] text-[#A3958B]">{product.name}</span>
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 cursor-pointer rounded-full bg-white/95 px-4 py-2 text-[12px] font-semibold text-[#382E2B] shadow-xs opacity-100 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
        >
          快速預覽
        </button>
      </div>

      <Link href={`/product/${product.id}`} className="block grow px-4 pt-4 text-inherit no-underline">
        <h3 className="mb-2 line-clamp-1 text-[14px] font-medium text-[#382E2B]">{product.name}</h3>
        {stockLabel && <p className={`mb-1 text-[12px] font-semibold ${soldOut ? 'text-[#7A6E65]' : 'text-[#B35B48]'}`}>{stockLabel}</p>}
        <div className="text-[14px] font-semibold text-[#B35B48]">HKD {Number(product.price).toFixed(1)}</div>
      </Link>
      <div className="px-4 pt-3 pb-4">
        <ColorSwatches product={product} products={products} className="mb-3" />
        <button
          type="button"
          onClick={() => add()}
          disabled={soldOut}
          className="affordance w-full cursor-pointer rounded-lg border border-[#EBE5DF] bg-[#FAF7F2] py-2.5 text-[13px] font-medium text-[#382E2B] hover:bg-[#B35B48] hover:text-white disabled:cursor-not-allowed disabled:bg-[#F4F0EA] disabled:text-[#A3958B]"
        >
          {soldOut ? '已售完' : '加入購物車'}
        </button>
      </div>

      {mounted && previewOpen && createPortal(
        <QuickView
          product={product}
          products={products}
          images={images}
          soldOut={soldOut}
          saved={savedNow}
          onClose={() => setPreviewOpen(false)}
          onAdd={add}
          onSave={remember}
        />,
        document.body,
      )}
      {mounted && note && createPortal(
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-4000 w-[min(100vw-2rem,24rem)] -translate-x-1/2 rounded-[30px] bg-[#382E2B] px-6 py-3 text-center text-[13px] font-medium text-[#FAF7F2] shadow-md md:bottom-8">
          {note}
        </div>,
        document.body,
      )}
    </article>
  );
}

function QuickView({
  product,
  products,
  images,
  soldOut,
  saved,
  onClose,
  onAdd,
  onSave,
}: {
  product: CardProduct;
  products: CatalogItem[];
  images: string[];
  soldOut: boolean;
  saved: boolean;
  onClose: () => void;
  onAdd: (quantity: number) => void;
  onSave: () => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const lines = previewLines(product.category, product.name);
  const colorNames = [product.colorName, ...(product.colors || []).map((color) => color.name)]
    .map((name) => name?.trim())
    .filter((name): name is string => !!name);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-2500 flex items-center justify-center bg-[#382E2B]/60 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`preview-${product.id}`}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[#FAF7F2] shadow-[0_24px_60px_rgba(56,46,43,0.18)] md:grid md:max-h-[90vh] md:grid-cols-2"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative h-48 shrink-0 overflow-hidden bg-[#F4F0EA] md:h-auto md:min-h-[28rem]">
          {images[0] ? (
            <Image src={images[0]} alt={product.name} fill sizes="(max-width: 768px) 100vw, 360px" className="object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-[32px]">{CATEGORY_MARK[product.category] || '✨'}</span>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 md:p-6">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 id={`preview-${product.id}`} className="font-serif text-[22px] text-[#382E2B]">{product.name}</h2>
            <button type="button" onClick={onClose} className="cursor-pointer text-[22px] text-[#7A6E65]" aria-label="關閉預覽">×</button>
          </div>
          <p className="mb-4 font-mono text-[18px] font-semibold text-[#B35B48]">HKD {Number(product.price).toFixed(1)}</p>
          <ColorSwatches product={product} products={products} linkable={false} className="mb-3" />
          <p className="mb-3 text-[13px] text-[#6E6058]">
            {colorNames.length > 0 ? `顏色：${colorNames.join('、')}` : '顏色以實拍為準。'}
          </p>
          <ul className="mb-5 space-y-2 text-[13px] leading-relaxed text-[#5C4D42]">
            {lines.map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B35B48]" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="mb-4 flex items-center gap-3">
            <button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))} className="cursor-pointer rounded-lg border border-[#EBE5DF] px-3 py-2" aria-label="減少數量">-</button>
            <span className="w-8 text-center font-mono">{quantity}</span>
            <button type="button" onClick={() => setQuantity((current) => Math.min(99, current + 1))} className="cursor-pointer rounded-lg border border-[#EBE5DF] px-3 py-2" aria-label="增加數量">+</button>
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" disabled={soldOut} onClick={() => onAdd(quantity)} className="cursor-pointer rounded-full bg-[#B35B48] px-4 py-3 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#C9B8B0]">
              {soldOut ? '已售完' : '加入購物車'}
            </button>
            <button type="button" onClick={onSave} className="cursor-pointer rounded-full border border-[#EBE5DF] bg-white px-4 py-3 text-[13px] font-semibold text-[#382E2B]">
              {saved ? '已在心願單' : '加入心願單'}
            </button>
            <Link href={`/product/${product.id}`} className="text-center text-[13px] font-semibold text-[#B35B48] no-underline">看完整商品頁</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
