'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import firebase from 'firebase/compat/app';
import SiteFooter from '@/components/SiteFooter';
import ProductGallery from '@/components/ProductGallery';
import ProductGuide from '@/components/ProductGuide';
import ColorSwatches from '@/components/ColorSwatches';
import BriefCopy from '@/components/BriefCopy';
import { useWishlist } from '@/components/WishlistProvider';
import { hotStockLabel } from '@/lib/stock-hint';
import { withoutDocumentId } from '@/lib/errors';
import type { CatalogColor, CatalogItem } from '@/lib/catalog';

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  tag?: string;
  stock?: number | null;
  description?: string;
  images?: string[];
  bagType?: string;
  colorName?: string;
  colorHex?: string;
  colorGroup?: string;
  colors?: CatalogColor[];
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export default function ProductDetailClient({ 
  initialId,
  initialProduct 
}: { 
  initialId: string; 
  initialProduct: Product | null
}) {
  const router = useRouter();

  const [product] = useState<Product | null>(initialProduct);
  const stockLabel = product ? hotStockLabel(product.tag, product.stock) : null;
  const soldOut = stockLabel === '已售完';
  const [quantity, setQuantity] = useState(1);
  const [navSearch, setNavSearch] = useState('');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);

  // 會員與收藏狀態
  const [currentUser, setCurrentUser] = useState<firebase.User | null>(null);
  const { saved, toggle } = useWishlist();
  const isFavorited = !!saved[initialId];

  // 吐司通知狀態
  const [toastMessage, setToastMessage] = useState('');
  const [isToastShow, setIsToastShow] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setIsToastShow(true);
    setTimeout(() => setIsToastShow(false), 2500);
  };

  useEffect(() => {
    const unsubscribe = db.collection('products').onSnapshot((snapshot) => {
      setCatalog(snapshot.docs.map((doc) => ({ id: doc.id, ...withoutDocumentId(doc.data()) }) as CatalogItem));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    return auth.onAuthStateChanged((user) => setCurrentUser(user));
  }, []);

  // 🌟 切換愛心收藏狀態
  const handleToggleFavorite = async () => {
    if (!initialId) return;
    const added = await toggle(initialId);
    showToast(added ? '已放入心願單' : '已從心願單移除');
  };

  const handleNavSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const keyword = navSearch ? navSearch.trim() : '';
      if (keyword) {
        router.push(`/?search=${encodeURIComponent(keyword)}`);
      }
    }
  };

  const updateQty = (change: number) => {
    setQuantity(prev => Math.max(1, prev + change));
  };

  const addToCart = () => {
    if (!product) return;

    // 🌟 根據登入狀態決定對應的 localStorage Key，與首頁完全同步
    const cartKey = currentUser ? `villa_atelier_cart_${currentUser.uid}` : 'villa_atelier_cart_guest';
    
    let cart: CartItem[] = [];
    try {
      const savedCart = localStorage.getItem(cartKey);
      if (savedCart) {
        const parsed: unknown = JSON.parse(savedCart);
        if (Array.isArray(parsed)) cart = parsed as CartItem[];
      }
    } catch {
      cart = [];
    }

    const item = cart.find((x) => x.id === product.id);
    if (item) {
      item.quantity += quantity;
    } else {
      cart.push({ 
        id: product.id, 
        name: product.name, 
        price: Number(product.price), 
        quantity 
      });
    }

    localStorage.setItem(cartKey, JSON.stringify(cart));
    showToast(`已將「${product.name}」放入購物車`);
    
    setTimeout(() => {
      router.push('/');
    }, 1000);
  };

  if (!product) {
    return (
      <div className="bg-[#FAF7F2] text-[#382E2B] min-h-screen flex flex-col font-sans">
        <div className="flex flex-1 items-center justify-center">
          <div className="text-[18px] text-[#7A6E65]">選品不存在或已下架。</div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const validImages = product.images 
    ? product.images.filter(img => img && typeof img === 'string' && img.trim() !== '') 
    : [];
  const hasImages = validImages.length > 0;
  const descText = product.description || '尺寸與顏色見下方。\n現貨狀態以按鈕為準。';

  return (
    <div className="bg-[#FAF7F2] text-[#382E2B] min-h-screen font-sans">
      {/* 導覽列 */}
      <nav className="fixed top-0 left-0 w-full bg-[#FAF7F2]/98 backdrop-blur-sm flex flex-col md:flex-row justify-between items-center py-3 md:py-0 px-[5%] z-1000 border-b border-[#EBE5DF] gap-3 md:h-18.75">
        <div className="w-full md:w-auto flex justify-between items-center">
          <Link href="/" className="text-[18px] font-bold tracking-[3px] uppercase text-[#B35B48] no-underline">
            VILLA ATELIER
          </Link>
          <div className="flex md:hidden items-center">
            <Link href="/" className="affordance flex items-center gap-1.5 text-[13px] font-medium text-[#382E2B] py-1.5 px-3 rounded-[20px] bg-[#F4F0EA] border border-[#EBE5DF] no-underline whitespace-nowrap">
              <span>←</span> 返回首頁
            </Link>
          </div>
        </div>
        
        <div className="w-full md:grow md:max-w-100 md:min-w-37.5">
          <input 
            type="text" 
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            onKeyDown={handleNavSearch}
            className="w-full py-2 px-4.5 border border-[#EBE5DF] rounded-[20px] text-[13px] outline-none bg-white transition focus:border-[#B35B48]"
            placeholder="🔍 搜尋選品名稱或分類..." 
          />
        </div>

        <div className="hidden md:flex items-center gap-3.75 shrink-0">
          <Link href="/" className="affordance flex items-center gap-1.5 text-[13px] font-medium cursor-pointer text-[#382E2B] py-2 px-3.5 rounded-[20px] bg-[#F4F0EA] border border-[#EBE5DF] no-underline hover:bg-[#B35B48] hover:text-white whitespace-nowrap">
            <span>←</span> 返回首頁
          </Link>
        </div>
      </nav>

      {/* 主內容區 */}
      <main className="max-w-275 mx-auto pt-33.75 md:pt-26.25 pb-15 px-[5%] grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* 圖片展示區 */}
        {hasImages ? (
          <ProductGallery images={validImages} name={product.name} />
        ) : (
          <div className="relative w-full h-87.5 md:h-125 bg-[#F4F0EA] border border-[#EBE5DF] rounded-2xl overflow-hidden flex flex-col items-center justify-center gap-3 text-[#8C7B70]">
            <span className="text-[40px]">{product.category === 'BAGS' ? '👜' : product.category === 'ACCESSORY' ? '💍' : product.category === 'DAILY WEAR' ? '👕' : '✨'}</span>
            <span className="text-[15px] px-6 text-center">{product.name}</span>
          </div>
        )}

        {/* 右側資訊區 */}
        <div className="py-2.5 flex flex-col justify-center">
          <div className="text-[13px] text-[#7A6E65] mb-3">
            <button 
              type="button"
              className="bg-transparent border-none text-[#7A6E65] cursor-pointer text-[13px] p-0 hover:underline" 
              onClick={() => router.push('/')}
            >
              首頁
            </button> / {product.category} / {product.name}
          </div>

          {/* 🌟 標題與愛心收藏按鈕 */}
          <div className="flex justify-between items-start gap-4 mb-3">
            <h1 className="text-[24px] md:text-[28px] font-serif font-semibold leading-[1.3] text-[#382E2B]">{product.name}</h1>
            <button 
              type="button"
              onClick={handleToggleFavorite}
              className="w-9 h-9 bg-white rounded-full flex items-center justify-center shrink-0 border border-[#EBE5DF] transition hover:scale-110 cursor-pointer shadow-xs"
              title={isFavorited ? '從心願單移除' : '加入心願單'}
            >
              <span className={`text-[16px] transition ${isFavorited ? 'text-[#B35B48] scale-110' : 'text-stone-300 hover:text-stone-500'}`}>
                {isFavorited ? '♥' : '♡'}
              </span>
            </button>
          </div>

          <div className="text-[20px] md:text-[22px] font-semibold font-mono text-[#B35B48] mb-3.75">HKD {Number(product.price).toFixed(1)}</div>
          <ColorSwatches product={product} products={catalog.length ? catalog : [product]} className="mb-4" />
          {stockLabel && (
            <p className={`-mt-2 mb-3.75 text-[13px] font-semibold ${soldOut ? 'text-[#7A6E65]' : 'text-[#B35B48]'}`}>
              {stockLabel}
            </p>
          )}
          
          <BriefCopy text={descText} className="mb-3" />
          <a href="#size-guide" className="mb-5 inline-block text-[13px] font-semibold text-[#B35B48] underline">
            查看公分尺寸、試穿與洗滌說明
          </a>
          
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3.75 mt-5 mb-3">
            <div className="flex items-center justify-center border border-[#EBE5DF] rounded-xl overflow-hidden bg-white">
              <button type="button" className="bg-transparent border-none py-3 px-4 text-[16px] cursor-pointer text-[#382E2B] transition hover:bg-[#F4F0EA]" onClick={() => updateQty(-1)}>-</button>
              <input type="number" value={quantity} readOnly className="w-12.5 md:pl-5 text-center border-none bg-transparent text-[15px] font-semibold font-mono outline-none text-[#382E2B]" />
              <button type="button" className="bg-transparent border-none py-3 px-4 text-[16px] cursor-pointer text-[#382E2B] transition hover:bg-[#F4F0EA]" onClick={() => updateQty(1)}>+</button>
            </div>
            <button 
              type="button"
              className="affordance grow bg-[#B35B48] text-white p-4 border-none rounded-xl text-[15px] font-semibold cursor-pointer hover:bg-[#9B4C3A] shadow-xs disabled:cursor-not-allowed disabled:bg-[#C9B8B0]"
              onClick={addToCart}
              disabled={soldOut}
            >
              {soldOut ? '已售完' : '加入購物車'}
            </button>
          </div>
        </div>
      </main>

      <ProductGuide category={product.category} name={product.name} />

      {/* 吐司通知 */}
      <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 bg-[#382E2B] text-[#FAF7F2] px-6 py-3 rounded-full text-[13px] font-medium z-5000 transition-transform duration-500 shadow-md ${isToastShow ? 'translate-y-0' : 'translate-y-[300%]'}`}>
        {toastMessage}
      </div>
      <SiteFooter />
    </div>
  );
}