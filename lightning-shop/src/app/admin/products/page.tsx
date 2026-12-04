'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { db } from '@/lib/firebase';
import firebase from 'firebase/compat/app';
import imageCompression from 'browser-image-compression';
import { errorMessage, withoutDocumentId } from '@/lib/errors';
import ColorSwatches from '@/components/ColorSwatches';
import VariantFields from '@/components/VariantFields';
import { adminAuthHeaders } from '@/lib/admin-auth-client';
import { variantFields, type CatalogColor } from '@/lib/catalog';

interface Product {
  id: string;
  name: string;
  category: string;
  tag?: string;
  price: number;
  stock?: number | null;
  description?: string;
  images?: string[];
  sku?: string;
  bagType?: string;
  colorName?: string;
  colorHex?: string;
  colorGroup?: string;
  colors?: CatalogColor[];
  createdAt?: firebase.firestore.Timestamp;
}

export default function AdminProductsListPage() {
  const [productsMap, setProductsMap] = useState<{ [key: string]: Product }>({});
  const [allProductsList, setAllProductsList] = useState<Product[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');

  // 🌟 勾選選取下架狀態
  const [selectedProductIds, setSelectedProductIds] = useState<{ [id: string]: boolean }>({});

  // 編輯 Modal 狀態
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('ACCESSORY');
  const [editTag, setEditTag] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editBagType, setEditBagType] = useState('');
  const [editColorGroup, setEditColorGroup] = useState('');
  const [editColorName, setEditColorName] = useState('');
  const [editColorHex, setEditColorHex] = useState('');
  const [editColors, setEditColors] = useState<CatalogColor[]>([]);
  
  // 圖片編輯狀態
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);

  const [isPriceOpen, setIsPriceOpen] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<{ [id: string]: string }>({});
  const [uniformPrice, setUniformPrice] = useState('');
  const [isSavingPrice, setIsSavingPrice] = useState(false);

  // 下架 Modal 狀態 (支援單筆或批量)
  const [isDiscontinueOpen, setIsDiscontinueOpen] = useState(false);
  const [discontinueTarget, setDiscontinueTarget] = useState<Product | null>(null);
  const [isBatchDiscontinue, setIsBatchDiscontinue] = useState(false);

  // 自定義網頁主題彈窗狀態
  const [customModal, setCustomModal] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    isConfirm?: boolean;
    onConfirm?: () => void;
  }>({
    isOpen: false,
    message: '',
    isConfirm: false,
  });

  const showAlert = (message: string, title = '提示訊息') => {
    setCustomModal({
      isOpen: true,
      title,
      message,
      isConfirm: false,
    });
  };

  // 吐司提示
  const [toastMsg, setToastMsg] = useState('');
  const [isToastShow, setIsToastShow] = useState(false);

  // 初始化雲端即時監聽
  useEffect(() => {
    const unsubscribe = db.collection("products").orderBy("createdAt", "desc").onSnapshot((querySnapshot) => {
      const map: { [key: string]: Product } = {};
      const list: Product[] = [];

      querySnapshot.forEach((doc) => {
        const product = { id: doc.id, ...withoutDocumentId(doc.data()) } as Product;
        map[doc.id] = product;
        list.push(product);
      });

      setProductsMap(map);
      setAllProductsList(list);
    });

    return () => unsubscribe();
  }, []);

  const filteredList = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    if (!keyword) return allProductsList;

    return allProductsList.filter(p => {
      const skuMatch = p.id && p.id.toLowerCase().includes(keyword);
      const nameMatch = p.name && p.name.toLowerCase().includes(keyword);
      const categoryMatch = p.category && p.category.toLowerCase().includes(keyword);
      return skuMatch || nameMatch || categoryMatch;
    });
  }, [searchKeyword, allProductsList]);

  const showToast = (message: string) => {
    setToastMsg(message);
    setIsToastShow(true);
    setTimeout(() => setIsToastShow(false), 3000);
  };

  // 🌟 全選 / 取消全選
  const handleSelectAllToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allMap: { [id: string]: boolean } = {};
      filteredList.forEach(p => { allMap[p.id] = true; });
      setSelectedProductIds(allMap);
    } else {
      setSelectedProductIds({});
    }
  };

  // 單一勾選切換
  const handleCheckboxToggle = (productId: string) => {
    setSelectedProductIds(prev => ({
      ...prev,
      [productId]: !prev[productId]
    }));
  };

  // 開啟修改 Modal
  const openEditModal = (productId: string) => {
    const product = productsMap[productId];
    if (!product) return;

    setEditId(product.id);
    setEditName(product.name || '');
    setEditCategory(product.category || 'ACCESSORY');
    setEditTag(product.tag || '');
    setEditPrice(String(product.price || 0));
    setEditStock(typeof product.stock === 'number' ? String(product.stock) : '');
    setEditDescription(product.description || '');
    setEditBagType(product.bagType || '');
    setEditColorGroup(product.colorGroup || '');
    setEditColorName(product.colorName || '');
    setEditColorHex(product.colorHex || '');
    setEditColors(product.colors ? product.colors.map((color) => ({ ...color })) : []);

    setExistingImages(product.images ? [...product.images] : []);
    setNewImageFiles([]);
    setNewImagePreviews([]);

    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    setIsEditOpen(false);
  };

  // 處理編輯時選取的圖片與壓縮
  const handleEditImageSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    const totalCount = existingImages.length + newImageFiles.length + fileArray.length;

    if (totalCount > 15) {
      showAlert('商品圖片總數不能超過 15 張！', '數量限制');
      return;
    }

    const options = {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 2400,
      initialQuality: 0.92,
      useWebWorker: true,
    };

    const newFiles = [...newImageFiles];
    const newPreviews = [...newImagePreviews];

    for (const file of fileArray) {
      try {
        const compressedFile = await imageCompression(file, options);
        newFiles.push(compressedFile);
        newPreviews.push(URL.createObjectURL(compressedFile));
      } catch (error) {
        console.error('圖片壓縮失敗，改用原圖暫存:', error);
        newFiles.push(file);
        newPreviews.push(URL.createObjectURL(file));
      }
    }

    setNewImageFiles(newFiles);
    setNewImagePreviews(newPreviews);
    e.target.value = '';
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImageFiles(prev => prev.filter((_, i) => i !== index));
    setNewImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  // 儲存修改 (上傳至 Vercel Blob)
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);

    try {
      const authHeaders = await adminAuthHeaders();
      const uploadPromises = newImageFiles.map(async (file, i) => {
        const filename = `products/${editId}/${Date.now()}_${i}_${file.name}`;
        
        const response = await fetch(`/api/admin/blob-upload?filename=${encodeURIComponent(filename)}`, {
          method: 'POST',
          headers: authHeaders,
          body: file,
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || '圖片上傳至 Vercel Blob 失敗');
        }

        return data.url;
      });

      const newlyUploadedUrls = await Promise.all(uploadPromises);
      const finalImages = [...existingImages, ...newlyUploadedUrls];

      const updatedData = {
        name: editName,
        category: editCategory,
        tag: editTag,
        price: parseFloat(editPrice),
        stock: editStock.trim() === '' || !Number.isFinite(Math.floor(Number(editStock)))
          ? null
          : Math.max(0, Math.floor(Number(editStock))),
        description: editDescription,
        images: finalImages,
        ...variantFields({
          id: editId,
          bagType: editBagType,
          colorGroup: editColorGroup,
          colorName: editColorName,
          colorHex: editColorHex,
          colors: editColors,
        }),
      };

      await db.collection("products").doc(editId).update(updatedData);

      showToast('✅ 商品資料與圖片已成功更新！');
      setIsEditOpen(false);
    } catch (error: unknown) {
      showAlert('更新失敗： ' + errorMessage(error), '錯誤');
    } finally {
      setIsUpdating(false);
    }
  };

  // 從修改視窗內觸發的單筆下架
  const openSingleDiscontinueModalFromEdit = () => {
    const product = productsMap[editId];
    setIsEditOpen(false);
    if (product) {
      setDiscontinueTarget(product);
      setIsBatchDiscontinue(false);
      setIsDiscontinueOpen(true);
    }
  };

  const selectedIds = Object.keys(selectedProductIds).filter((id) => selectedProductIds[id] && productsMap[id]);

  const parseShopPrice = (value: string) => {
    const price = Number(value);
    if (!Number.isFinite(price) || price <= 0) return null;
    return Math.round(price * 10) / 10;
  };

  const openBatchPriceModal = () => {
    if (selectedIds.length === 0) {
      showAlert('請先勾選至少一項要改價的商品！', '未選取商品');
      return;
    }
    const drafts: { [id: string]: string } = {};
    selectedIds.forEach((id) => {
      drafts[id] = String(productsMap[id].price ?? '');
    });
    setPriceDrafts(drafts);
    setUniformPrice('');
    setIsPriceOpen(true);
  };

  const applyUniformPrice = () => {
    const price = parseShopPrice(uniformPrice);
    if (price === null) {
      showAlert('請輸入大於 0 的價格。', '價格不正確');
      return;
    }
    setPriceDrafts((current) => {
      const next = { ...current };
      Object.keys(next).forEach((id) => {
        next[id] = String(price);
      });
      return next;
    });
  };

  const confirmBatchPrice = async () => {
    const updates = selectedIds.map((id) => ({ id, price: parseShopPrice(priceDrafts[id] || '') }));
    if (updates.some((item) => item.price === null)) {
      showAlert('每一件商品都要填大於 0 的價格。', '價格不正確');
      return;
    }
    setIsSavingPrice(true);
    try {
      const batch = db.batch();
      updates.forEach((item) => {
        batch.update(db.collection('products').doc(item.id), { price: item.price });
      });
      await batch.commit();
      setSelectedProductIds({});
      setIsPriceOpen(false);
      showToast(`已更新 ${updates.length} 件商品的價格`);
    } catch (error: unknown) {
      showAlert('批次改價失敗： ' + errorMessage(error), '錯誤');
    } finally {
      setIsSavingPrice(false);
    }
  };

  // 🌟 批次選取下架
  const openBatchDiscontinueModal = () => {
    const count = Object.values(selectedProductIds).filter(Boolean).length;
    if (count === 0) {
      showAlert('請先勾選至少一項要下架的商品！', '未選取商品');
      return;
    }
    setIsBatchDiscontinue(true);
    setIsDiscontinueOpen(true);
  };

  // 執行下架確認
  const confirmDiscontinue = async () => {
    try {
      if (isBatchDiscontinue) {
        const idsToProcess = Object.keys(selectedProductIds).filter(id => selectedProductIds[id]);
        
        // 批次執行 Firestore 寫入 discontinued_products 並刪除 products
        const batch = db.batch();
        idsToProcess.forEach(id => {
          const p = productsMap[id];
          if (p) {
            const discRef = db.collection("discontinued_products").doc(id);
            batch.set(discRef, {
              name: p.name,
              sku: p.sku || id,
              category: p.category,
              tag: p.tag || "",
              price: p.price,
              stock: typeof p.stock === 'number' ? p.stock : null,
              description: p.description || "",
              images: p.images || [],
              ...variantFields(p),
              createdAt: p.createdAt || firebase.firestore.FieldValue.serverTimestamp(),
              discontinuedAt: firebase.firestore.FieldValue.serverTimestamp(),
            });

            const prodRef = db.collection("products").doc(id);
            batch.delete(prodRef);
          }
        });

        await batch.commit();
        setSelectedProductIds({});
        setIsDiscontinueOpen(false);
        showToast(`📥 已成功批次下架 ${idsToProcess.length} 件商品！`);

      } else if (discontinueTarget) {
        const productId = discontinueTarget.id;
        await db.collection("discontinued_products").doc(productId).set({
          name: discontinueTarget.name,
          sku: discontinueTarget.sku || productId,
          category: discontinueTarget.category,
          tag: discontinueTarget.tag || "",
          price: discontinueTarget.price,
          stock: typeof discontinueTarget.stock === 'number' ? discontinueTarget.stock : null,
          description: discontinueTarget.description || "",
          images: discontinueTarget.images || [],
          ...variantFields(discontinueTarget),
          createdAt: discontinueTarget.createdAt || firebase.firestore.FieldValue.serverTimestamp(),
          discontinuedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        await db.collection("products").doc(productId).delete();

        setIsDiscontinueOpen(false);
        showToast('📥 商品已成功下架並移至已下架頁面！');
      }
    } catch (error: unknown) {
      showAlert('下架失敗： ' + errorMessage(error), '錯誤');
    }
  };

  const selectedCount = Object.values(selectedProductIds).filter(Boolean).length;

  return (
    <>
      <div className="mb-6.25">
        <h1 className="text-[24px] font-serif font-semibold mb-1 text-[#382E2B]">現時上架貨品</h1>
        <p className="text-[#7A6E65] text-[14px]">勾選多件上架貨品後，可以批次修改價格或批次下架。</p>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 mb-6.25">
        <input 
          type="text" 
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          className="w-full max-w-100 p-[12px_18px] border border-[#EBE5DF] rounded-[30px] text-[14px] outline-none bg-white shadow-[0_2px_10px_rgba(56,46,43,0.02)] focus:border-[#B35B48] transition"
          aria-label="搜尋商品"
          placeholder="🔍 搜尋商品名稱、編號或分類..." 
        />
        
        {/* 🌟 批次操作按鈕 */}
        {selectedCount > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={openBatchPriceModal}
              className="cursor-pointer rounded-xl bg-[#382E2B] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#4E403B]"
            >
              批次修改價格 ({selectedCount})
            </button>
            <button
              type="button"
              onClick={openBatchDiscontinueModal}
              className="bg-rose-700 text-white px-5 py-2.5 rounded-xl text-xs font-semibold hover:bg-rose-800 transition shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <span>🗑️</span> 批次下架已選項目 ({selectedCount})
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgba(56,46,43,0.03)] border border-[#EBE5DF] w-full overflow-hidden">
        <div className="overflow-x-auto w-full p-4 md:p-6.25">
          <table className="w-full md:min-w-187.5 border-collapse text-left text-[14px]">
            <thead className="hidden md:table-header-group">
              <tr className="border-b-2 border-[#EBE5DF]">
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] w-12 text-center">
                  <input 
                    type="checkbox" 
                    onChange={handleSelectAllToggle}
                    checked={filteredList.length > 0 && filteredList.every(p => selectedProductIds[p.id])}
                    aria-label="全選目前列出的商品"
                    className="cursor-pointer accent-[#B35B48]"
                  />
                </th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap">商品編號</th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap">商品名稱</th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap">分類</th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap">標籤</th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap">售價 (HKD)</th>
                <th className="p-3.75 text-[#7A6E65] font-semibold text-[15px] whitespace-nowrap text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {allProductsList.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-[#7A6E65] py-7.5">目前尚無任何上架商品</td></tr>
              ) : filteredList.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-[#7A6E65] py-7.5">沒有找到符合條件的商品</td></tr>
              ) : (
                filteredList.map(p => (
                  <tr key={p.id} className="block md:table-row bg-white md:bg-transparent border md:border-none border-[#EBE5DF] rounded-lg md:rounded-none mb-3.75 md:mb-0 p-3.75 md:p-0 shadow-xs md:shadow-none hover:bg-[#FAF7F2] transition">
                    <td className="py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b md:border-[#EBE5DF] md:align-middle text-center">
                      <input 
                        type="checkbox" 
                        checked={!!selectedProductIds[p.id]}
                        onChange={() => handleCheckboxToggle(p.id)}
                        aria-label={`選取 ${p.name}`}
                        className="cursor-pointer accent-[#B35B48]"
                      />
                    </td>
                    <td className="flex justify-between items-center py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b md:border-[#EBE5DF] md:align-middle font-medium text-[#382E2B] whitespace-break-spaces md:whitespace-nowrap">
                      <span className="md:hidden text-[#7A6E65] text-[12px] font-semibold">商品編號</span>
                      {p.id}
                    </td>
                    <td className="flex justify-between items-center py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b md:border-[#EBE5DF] md:align-middle font-medium text-[#382E2B] text-right md:text-left">
                      <span className="md:hidden text-[#7A6E65] text-[12px] font-semibold text-left">商品名稱</span>
                      <span className="flex w-50 flex-col items-end gap-2 md:w-auto md:items-start">
                        <span>{p.name}</span>
                        <ColorSwatches product={p} products={allProductsList} linkable={false} />
                      </span>
                    </td>
                    <td className="flex justify-between items-center py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b md:border-[#EBE5DF] md:align-middle text-[#6E6058]">
                      <span className="md:hidden text-[#7A6E65] text-[12px] font-semibold">商品分類</span>
                      {p.category}
                    </td>
                    <td className="flex justify-between items-center py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b md:border-[#EBE5DF] md:align-middle text-[#6E6058]">
                      <span className="md:hidden text-[#7A6E65] text-[12px] font-semibold">標籤</span>
                      {p.tag ? (
                        <span className={`inline-block px-2.5 py-1 rounded text-[11px] font-semibold ${p.tag.toLowerCase() === 'hot' ? 'bg-[#B35B48] text-white' : 'bg-[#382E2B] text-white'}`}>
                          {p.tag}
                        </span>
                      ) : (
                        <span className="text-[#A3958B]">無</span>
                      )}
                    </td>
                    <td className="flex justify-between items-center py-1.5 md:py-3.75 md:px-3.75 md:table-cell md:border-b border-[#EBE5DF] md:align-middle">
                      <span className="md:hidden text-[#7A6E65] text-[12px] font-semibold">售價</span>
                      HKD {Number(p.price).toFixed(1)}
                    </td>
                    <td className="flex flex-col md:table-cell py-3 md:py-3.75 md:px-3.75 border-t md:border-t-0 md:border-b border-[#EBE5DF] md:align-middle mt-3 md:mt-0 pt-3 md:pt-3.75 md:whitespace-nowrap md:text-right">
                      {/* 🌟 列表中僅保留修改按鈕，已移除一鍵下架按鈕 */}
                      <button 
                        className="w-full md:w-auto bg-[#B35B48] text-white border-none px-4 p-2.5 md:p-[6px_14px] rounded-md cursor-pointer text-[14px] md:text-[13px] hover:bg-[#9B4C3A] transition shadow-xs" 
                        onClick={() => openEditModal(p.id)}
                      >
                        修改
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 修改商品 Modal */}
      {isEditOpen && (
        <>
          <div className="fixed inset-0 bg-[#382E2B]/40 backdrop-blur-xs z-1500" onClick={closeEditModal} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-137.5 max-h-[85vh] bg-[#FAF7F2] border border-[#EBE5DF] rounded-2xl shadow-2xl z-2500 flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#EBE5DF] flex justify-between items-center bg-[#F4F0EA]">
              <h2 className="text-[18px] font-serif font-semibold text-[#382E2B]">修改商品資料</h2>
              <button className="bg-transparent border-none text-[26px] cursor-pointer text-[#7A6E65]" onClick={closeEditModal}>&times;</button>
            </div>
            <div className="p-6 overflow-y-auto">
              <form onSubmit={handleUpdateSubmit}>
                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">商品名稱</label>
                  <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48]" required />
                </div>
                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">商品分類</label>
                  <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48]" required>
                    <option value="ACCESSORY">精緻飾品 (ACCESSORY)</option>
                    <option value="DAILY WEAR">日常衣著 (DAILY WEAR)</option>
                    <option value="BAGS">包款配件 (BAGS)</option>
                  </select>
                </div>
                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">行銷標籤</label>
                  <select value={editTag} onChange={(e) => setEditTag(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48]">
                    <option value="">無標籤</option>
                    <option value="NEW">全新商品 (NEW)</option>
                    <option value="HOT">熱賣單品 (HOT)</option>
                  </select>
                </div>
                <VariantFields
                  bagType={editBagType}
                  colorGroup={editColorGroup}
                  colorName={editColorName}
                  colorHex={editColorHex}
                  colors={editColors}
                  onBagType={setEditBagType}
                  onColorGroup={setEditColorGroup}
                  onColorName={setEditColorName}
                  onColorHex={setEditColorHex}
                  onColors={setEditColors}
                />
                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">商品售價 (HKD)</label>
                  <input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48]" step="0.1" min="0" required />
                </div>
                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">庫存數量（5 件以下會出現在儀表板）</label>
                  <input type="number" value={editStock} onChange={(e) => setEditStock(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48]" step="1" min="0" placeholder="尚未記入" />
                </div>

                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">商品圖片 (最多 15 張)</label>
                  <p className="mb-2 text-[12px] text-[#8C7B70]">第一張是封面。第二張會在列表滑過時換成背面或上身照。</p>
                  <p className="mb-2 text-[12px] text-[#8C7B70]">第一張是封面。第二張會在列表滑過時換成背面或上身照。</p>
                  <div className="border-2 border-dashed border-[#EBE5DF] rounded-lg p-[25px_15px] text-center bg-white cursor-pointer hover:border-[#B35B48] transition relative">
                    <input type="file" accept="image/*" multiple onChange={handleEditImageSelection} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                    <div className="text-[13px] text-[#7A6E65] pointer-events-none">
                      📁 <strong className="text-[#382E2B]">點擊此處</strong> 或將圖片檔案拖曳至此新增<br/>
                      <span className="text-[11px] text-[#8C7B70]">可加入不同角度與細節實拍，前台可以放大檢視</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-2.5 mt-2.5">
                    {existingImages.map((url, idx) => (
                      <div key={`existing-${idx}`} className="relative w-20 h-20 rounded-lg border border-[#EBE5DF] overflow-hidden bg-[#F4F0EA] flex items-center justify-center">
                        <Image src={url} alt="既有圖片" fill unoptimized sizes="80px" className="object-cover" />
                        <button type="button" onClick={() => removeExistingImage(idx)} className="absolute top-1 right-1 bg-[#382E2B]/60 text-white border-none rounded-full w-4.5 h-4.5 text-[10px] flex items-center justify-center cursor-pointer hover:bg-rose-700">&times;</button>
                      </div>
                    ))}
                    {newImagePreviews.map((url, idx) => (
                      <div key={`new-${idx}`} className="relative w-20 h-20 rounded-lg border border-[#EBE5DF] overflow-hidden bg-[#F4F0EA] flex items-center justify-center">
                        <Image src={url} alt="新選取圖片" fill unoptimized sizes="80px" className="object-cover" />
                        <button type="button" onClick={() => removeNewImage(idx)} className="absolute top-1 right-1 bg-[#382E2B]/60 text-white border-none rounded-full w-4.5 h-4.5 text-[10px] flex items-center justify-center cursor-pointer hover:bg-rose-700">&times;</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mb-5">
                  <label className="block text-[13px] font-semibold mb-2 text-[#6E6058]">商品詳細描述</label>
                  <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="w-full p-3 border border-[#EBE5DF] rounded-lg text-[14px] outline-none bg-white focus:border-[#B35B48] resize-y" rows={4} required />
                </div>
                
                <button type="submit" disabled={isUpdating} className="w-full bg-[#B35B48] text-white p-4 rounded-lg font-semibold cursor-pointer hover:bg-[#9B4C3A] transition mt-2 shadow-xs">
                  {isUpdating ? '正在上傳至 Vercel Blob 並更新資料...' : '儲存修改'}
                </button>
                <button type="button" onClick={openSingleDiscontinueModalFromEdit} className="w-full bg-rose-700 text-white p-4 rounded-lg font-semibold cursor-pointer hover:bg-rose-800 transition mt-3 shadow-xs">
                  下架商品
                </button>
              </form>
            </div>
          </div>
        </>
      )}

      {isPriceOpen && (
        <>
          <div className="fixed inset-0 bg-[#382E2B]/40 backdrop-blur-xs z-1500" onClick={() => !isSavingPrice && setIsPriceOpen(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex max-h-[85vh] w-[90%] max-w-137.5 flex-col overflow-hidden rounded-2xl border border-[#EBE5DF] bg-[#FAF7F2] shadow-2xl z-2500">
            <div className="flex items-center justify-between border-b border-[#EBE5DF] bg-[#F4F0EA] p-6">
              <h2 className="font-serif text-[18px] font-semibold text-[#382E2B]">批次修改價格</h2>
              <button type="button" className="cursor-pointer border-none bg-transparent text-[26px] text-[#7A6E65]" onClick={() => !isSavingPrice && setIsPriceOpen(false)}>&times;</button>
            </div>
            <div className="overflow-y-auto p-6">
              <p className="mb-4 text-[13px] leading-relaxed text-[#6E6058]">已選 {selectedIds.length} 件。可以逐件填新價格，或先填一個價格再套用到全部。</p>
              <div className="mb-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={uniformPrice}
                  onChange={(event) => setUniformPrice(event.target.value)}
                  placeholder="同一價格 HKD"
                  className="w-full rounded-lg border border-[#EBE5DF] bg-white p-3 text-[14px] outline-none focus:border-[#B35B48]"
                />
                <button type="button" onClick={applyUniformPrice} className="cursor-pointer whitespace-nowrap rounded-lg border border-[#EBE5DF] bg-white px-4 py-3 text-[13px] font-semibold text-[#382E2B] hover:bg-[#F4F0EA]">
                  套用到全部
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {selectedIds.map((id) => {
                  const product = productsMap[id];
                  return (
                    <label key={id} className="grid gap-1 rounded-lg border border-[#EBE5DF] bg-white p-3 text-[13px] sm:grid-cols-[1fr_8rem] sm:items-center">
                      <span>
                        <span className="block font-semibold text-[#382E2B]">{product.name}</span>
                        <span className="text-[#8C7B70]">現價 HKD {Number(product.price).toFixed(1)}</span>
                      </span>
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        aria-label={`${product.name} 的新價格`}
                        value={priceDrafts[id] || ''}
                        onChange={(event) => setPriceDrafts((current) => ({ ...current, [id]: event.target.value }))}
                        className="w-full rounded-lg border border-[#EBE5DF] p-2.5 text-[14px] outline-none focus:border-[#B35B48]"
                      />
                    </label>
                  );
                })}
              </div>
              <button type="button" disabled={isSavingPrice} onClick={confirmBatchPrice} className="mt-5 w-full cursor-pointer rounded-lg border-none bg-[#B35B48] p-4 font-semibold text-white hover:bg-[#9B4C3A] disabled:opacity-60">
                {isSavingPrice ? '正在更新價格...' : '確認修改價格'}
              </button>
              <button type="button" disabled={isSavingPrice} onClick={() => setIsPriceOpen(false)} className="mt-2.5 w-full cursor-pointer rounded-lg bg-[#F4F0EA] p-4 font-semibold text-[#382E2B] hover:bg-[#EBE5DF] disabled:opacity-60">
                取消
              </button>
            </div>
          </div>
        </>
      )}

      {/* 下架確認 Modal (支援單筆或批量) */}
      {isDiscontinueOpen && (
        <>
          <div className="fixed inset-0 bg-[#382E2B]/40 backdrop-blur-xs z-1500" onClick={() => setIsDiscontinueOpen(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-137.5 bg-[#FAF7F2] border border-[#EBE5DF] rounded-2xl shadow-2xl z-2500 flex flex-col overflow-hidden">
            <div className="p-6 border-b border-[#EBE5DF] flex justify-between items-center bg-[#F4F0EA]">
              <h2 className="text-[18px] font-serif font-semibold text-[#382E2B]">確認下架商品</h2>
              <button className="bg-transparent border-none text-[26px] cursor-pointer text-[#7A6E65]" onClick={() => setIsDiscontinueOpen(false)}>&times;</button>
            </div>
            <div className="p-6">
              <p className="text-[14px] text-[#6E6058] mb-6.25 leading-relaxed">
                {isBatchDiscontinue 
                  ? `確定要將已勾選的 ${selectedCount} 件商品批次下架嗎？下架後將統一移至已下架頁面。`
                  : `確定要將「${discontinueTarget?.name}」下架嗎？下架後將移至已下架頁面。`
                }
              </p>
              <button type="button" onClick={confirmDiscontinue} className="w-full bg-rose-700 text-white p-4 rounded-lg font-semibold cursor-pointer hover:bg-rose-800 transition shadow-xs">
                確認下架
              </button>
              <button type="button" onClick={() => setIsDiscontinueOpen(false)} className="w-full bg-[#F4F0EA] text-[#382E2B] p-4 rounded-lg font-semibold cursor-pointer hover:bg-[#EBE5DF] transition mt-2.5">
                取消
              </button>
            </div>
          </div>
        </>
      )}

      {/* 全域自定義網頁主題彈出介面 */}
      {customModal.isOpen && (
        <div className="fixed inset-0 bg-[#382E2B]/40 backdrop-blur-xs z-5000 flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#EBE5DF] rounded-2xl w-full max-w-sm p-6 shadow-[0_10px_40px_rgba(56,46,43,0.15)] animate-in fade-in zoom-in duration-200">
            <h3 className="text-base font-serif font-semibold text-[#382E2B] mb-2.5">
              {customModal.title || '提示訊息'}
            </h3>
            <p className="text-xs text-[#6E6058] mb-6 whitespace-pre-wrap leading-relaxed">
              {customModal.message}
            </p>
            <div className="flex justify-end gap-3">
              {customModal.isConfirm && (
                <button
                  type="button"
                  onClick={() => setCustomModal(prev => ({ ...prev, isOpen: false }))}
                  className="px-4 py-2 bg-[#F4F0EA] text-[#382E2B] border border-[#EBE5DF] rounded-lg text-xs font-semibold hover:bg-[#EBE5DF] transition cursor-pointer"
                >
                  取消
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (customModal.onConfirm) customModal.onConfirm();
                  setCustomModal(prev => ({ ...prev, isOpen: false }));
                }}
                className="px-5 py-2 bg-[#B35B48] text-white rounded-lg text-xs font-semibold hover:bg-[#9B4C3A] transition shadow-xs cursor-pointer"
              >
                確定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 吐司通知 */}
      <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 bg-[#382E2B] text-[#FAF7F2] px-6 py-3 rounded-full text-[13px] font-medium z-3000 transition-transform duration-500 shadow-md ${isToastShow ? 'translate-y-0' : 'translate-y-[300%]'}`}>
        {toastMsg}
      </div>
    </>
  );
}