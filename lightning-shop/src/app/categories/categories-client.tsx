'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import firebase from 'firebase/compat/app';
import { db } from '@/lib/firebase';
import { withoutDocumentId } from '@/lib/errors';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import CatalogFilters from '@/components/CatalogFilters';
import ProductCard from '@/components/ProductCard';
import { ProductSkeletonGrid } from '@/components/ProductSkeleton';
import { applyCatalogFilters, colorChoices, isCatalogSort, type CatalogColor, type CatalogSort } from '@/lib/catalog';

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  tag?: string;
  stock?: number | null;
  images?: string[];
  bagType?: string;
  colorName?: string;
  colorHex?: string;
  colorGroup?: string;
  colors?: CatalogColor[];
  createdAt?: firebase.firestore.Timestamp;
}

const CATEGORIES = [
  { id: 'all', label: '全部選品 ALL' },
  { id: 'DAILY WEAR', label: '日常服飾 DAILY WEAR' },
  { id: 'BAGS', label: '精選包袋 BAGS' },
  { id: 'ACCESSORY', label: '質感飾品 ACCESSORY' },
] as const;

function isCategoryId(value: string): value is (typeof CATEGORIES)[number]['id'] {
  return CATEGORIES.some((item) => item.id === value);
}

export default function CategoriesClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category') || 'all';
  const category = isCategoryId(categoryParam) ? categoryParam : 'all';
  const keyword = searchParams.get('q') || '';
  const hotOnly = searchParams.get('hot') === '1';
  const sortParam = searchParams.get('sort') || 'newest';
  const sort: CatalogSort = isCatalogSort(sortParam) ? sortParam : 'newest';
  const priceMin = searchParams.get('min') || '';
  const priceMax = searchParams.get('max') || '';
  const bagType = searchParams.get('bag') || 'all';
  const color = searchParams.get('color') || 'all';

  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState(keyword);
  const [draftKeyword, setDraftKeyword] = useState(keyword);
  if (keyword !== draftKeyword) {
    setDraftKeyword(keyword);
    setDraft(keyword);
  }

  useEffect(() => {
    const unsubscribe = db.collection('products').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
      const list: Product[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...withoutDocumentId(doc.data()) } as Product);
      });
      setProducts(list);
      setReady(true);
    }, () => setReady(true));
    return () => unsubscribe();
  }, []);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: products.length };
    for (const item of CATEGORIES) {
      if (item.id === 'all') continue;
      result[item.id] = products.filter((product) => product.category?.trim() === item.id).length;
    }
    return result;
  }, [products]);

  const visible = useMemo(() => applyCatalogFilters(products, {
    keyword,
    category,
    hotOnly,
    sort,
    priceMin,
    priceMax,
    bagType,
    color,
  }), [products, category, keyword, hotOnly, sort, priceMin, priceMax, bagType, color]);

  const updateQuery = (
    nextCategory: string,
    nextKeyword: string,
    nextHot = hotOnly,
    nextSort: CatalogSort = sort,
    extra: Partial<{ priceMin: string; priceMax: string; bagType: string; color: string }> = {},
  ) => {
    const nextMin = extra.priceMin ?? priceMin;
    const nextMax = extra.priceMax ?? priceMax;
    const nextBag = extra.bagType ?? bagType;
    const nextColor = extra.color ?? color;
    const params = new URLSearchParams();
    if (nextCategory !== 'all') params.set('category', nextCategory);
    if (nextKeyword) params.set('q', nextKeyword);
    if (nextHot) params.set('hot', '1');
    if (nextSort !== 'newest') params.set('sort', nextSort);
    if (nextMin.trim()) params.set('min', nextMin.trim());
    if (nextMax.trim()) params.set('max', nextMax.trim());
    if (nextBag !== 'all') params.set('bag', nextBag);
    if (nextColor !== 'all') params.set('color', nextColor);
    const query = params.toString();
    router.replace(query ? `/categories?${query}` : '/categories', { scroll: false });
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] font-sans text-[#382E2B]">
      <SiteHeader
        selectedCategory={category}
        onMegaSelect={(nextCategory, nextKeyword) => updateQuery(nextCategory || 'all', nextKeyword, false)}
      />
      <main className="mx-auto w-full max-w-300 px-[4%] pt-36 pb-24">
        <header className="mb-10 text-center">
          <p className="mb-2 text-[11px] tracking-[3px] text-[#A3958B] uppercase">Complete Catalog</p>
          <h1 className="font-serif text-[24px] tracking-[3px] text-[#382E2B] sm:text-[28px]">全站選品分類</h1>
          <p className="mt-2 text-[13px] text-[#7A6E65]">
            瀏覽完整 {products.length} 件季節館藏，依生活場景篩選您的理想單品
          </p>
        </header>

        <div className="mb-8 flex flex-wrap justify-center gap-2.5">
          {CATEGORIES.map((item) => {
            const active = category === item.id && !hotOnly;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateQuery(item.id, draft, false)}
                className={`affordance cursor-pointer rounded-full px-5 py-2.5 text-[13px] font-medium ${
                  active
                    ? 'bg-[#B35B48] text-white shadow-xs'
                    : 'border border-[#EBE5DF] bg-[#F4F0EA] text-[#5C4D42] hover:bg-[#E6DCD2]'
                }`}
              >
                {item.label} ({counts[item.id] || 0})
              </button>
            );
          })}
        </div>

        <div className="mx-auto mb-12 flex max-w-4xl flex-col gap-3">
          <input
            type="text"
            value={draft}
            onChange={(event) => {
              const next = event.target.value;
              setDraft(next);
              updateQuery(category, next);
            }}
            placeholder="🔍 在此分類中搜尋商品名稱或材質..."
            aria-label="搜尋目錄"
            className="min-w-0 rounded-full border border-[#EBE5DF] bg-white px-5 py-3.5 text-[14px] shadow-[0_2px_10px_rgba(56,46,43,0.02)] outline-none transition focus:border-[#B35B48]"
          />
          <CatalogFilters
            sort={sort}
            bagType={bagType}
            color={color}
            priceMin={priceMin}
            priceMax={priceMax}
            colors={colorChoices(products)}
            onChange={(patch) => {
              const nextSort = patch.sort && isCatalogSort(patch.sort) ? patch.sort : sort;
              updateQuery(category, draft, hotOnly, nextSort, {
                priceMin: patch.priceMin ?? priceMin,
                priceMax: patch.priceMax ?? priceMax,
                bagType: patch.bagType ?? bagType,
                color: patch.color ?? color,
              });
            }}
          />
          {(priceMin || priceMax || bagType !== 'all' || color !== 'all') && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => updateQuery(category, draft, hotOnly, sort, { priceMin: '', priceMax: '', bagType: 'all', color: 'all' })}
                className="affordance cursor-pointer rounded-full border border-[#EBE5DF] bg-white px-4 py-2 text-[12px] text-[#382E2B]"
              >
                清除價格、包款與色系
              </button>
            </div>
          )}
        </div>

        {hotOnly && (
          <div className="mb-8 flex items-center justify-center gap-3 text-[13px] text-[#7A6E65]">
            <p>目前顯示熱銷單品</p>
            <button
              type="button"
              onClick={() => updateQuery(category, draft, false)}
              className="cursor-pointer rounded-full border border-[#EBE5DF] bg-white px-3 py-1 text-[12px] text-[#382E2B] transition hover:bg-[#F4F0EA]"
            >
              顯示全部
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-[36px_26px] md:grid-cols-3">
          {!ready ? (
            <ProductSkeletonGrid count={6} />
          ) : visible.length === 0 ? (
            <p className="col-span-full py-16 text-center text-[#888]">沒有找到符合條件的選品。</p>
          ) : (
            visible.map((product, index) => (
              <ProductCard key={product.id} product={product} products={products} eager={index === 0} />
            ))
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
