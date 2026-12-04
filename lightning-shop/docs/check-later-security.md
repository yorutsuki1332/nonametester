# 稍後檢查／待修正清單

最後更新：2026-12-05  
專案：`tester-ec75c`

---

## A. 已完成（需再手動複測）

Firestore rules 已 deploy。建議勾完再關單。

- [ ] 未登入／非管理員無法列出全部訂單
- [ ] 前台下單成功，訂單編號為 `YYYYMM###`（`settings/order_seq`）
- [ ] 註冊寄驗證碼：需已登入；未帶 token → 401
- [ ] 驗證頁：須用註冊信箱登入後再輸入 6 碼
- [ ] 後台出貨通知：需管理員；未登入 → 401
- [ ] 會員無法自行把 `storeCredit` 調高
- [ ] 非管理員無法任意改 coupon（只能扣 `usesLeft`）
- [ ] 後台僅 `ADMIN_EMAILS` 白名單可進；其他 Auth 帳號應見「沒有後台權限」
- [ ] 永久刪除商品會清本店 Vercel Blob（非 Firebase Storage 舊圖）
- [ ] 舊 Firebase Storage 圖可走 `next/image`（`remotePatterns`）

相關：`firestore.rules`、`src/app/page.tsx`、`src/app/verify/page.tsx`、`src/app/api/send-*`、`src/app/api/admin/blob-upload`、`src/app/api/blob/delete`、`.env.local` 白名單、`settings/admins`

---

## B. 待修正（高優先）

### B1. 結帳不信任伺服器
- 現象：價錢、總額、品項由前端寫入 Firestore；不扣庫存。
- 路徑：`src/app/page.tsx`（checkout）
- 建議：改 API／Cloud Function 驗價、扣庫存、再寫訂單。

### B2. 「略過付款」與假金流
- 現象：預設 `paymentMethod: 'skip'`；信用卡只存末四碼摘要；Apple Pay 無 PSP。
- 路徑：`src/app/page.tsx`（`CheckoutPayment`、`handleCheckoutSubmit`）
- 建議：正式環境拿掉 skip／卡號表單，或接 Stripe 等；文案標明「尚未收款」。

### B3. `users` 單文件 get 仍開放
- 現象：rules 為了帳戶 ID 登入允許 `users/{id}` get；猜到 accountId 可能讀到 email／電話。
- 路徑：`firestore.rules`；登入流程 `src/app/page.tsx`
- 建議：改 email 登入，或用 Callable／Admin API 解析 accountId → email。

### B4. Admin 白名單三處易漂移
- 現象：`ADMIN_EMAILS`、`NEXT_PUBLIC_ADMIN_EMAILS`、`settings/admins.emails` 需手動同步；`NEXT_PUBLIC_*` 會進 bundle。
- 建議：單一來源（只留 `settings/admins` + 伺服器讀取），UI 用 API 判斷是否管理員。

### B5. 郵件仍用 Resend 測試寄件者
- 現象：`onboarding@resend.dev`
- 路徑：`src/lib/email.ts`、`src/app/api/send-code/route.ts`、`src/app/api/send-welcome/route.ts`
- 建議：驗證自有網域後改 `from`。

---

## C. 待修正（中優先／體驗）

### C1. 聯絡／客服表單沒有真的寄信
- 現象：文案像會回信，實際只寫 `inquiries`。
- 路徑：`src/components/SupportDock.tsx`、`src/app/contact/page.tsx`
- 建議：改文案，或加通知信／後台紅點。

### C2. WhatsApp／Instagram 未設定
- 路徑：`src/lib/support.ts`（空字串）
- 建議：填號碼／網址，或隱藏區塊。

### C3. 帳戶註銷順序錯誤
- 現象：先 `currentUser.delete()`，再清 Firestore；Auth 刪掉後常清不了，且改 coupons／orders 需管理員。
- 路徑：`src/app/account/page.tsx`
- 建議：先寫 soft-delete，再刪 Auth；敏感欄位改走 Admin API。

### C4. 註冊先建 Auth 再驗證
- 現象：步驟 1 就 `createUserWithEmailAndPassword`，未完成驗證會留幽靈帳號。
- 路徑：`src/app/page.tsx`
- 建議：驗證完成再建，或過期清未驗證帳號。

### C5. 帳戶 ID 登入 UX
- 現象：用 accountId 查 `users` 再拿 email 登 Firebase，與一般電商習慣不同。
- 路徑：`src/app/page.tsx`
- 建議：支援直接 email 登入（也有助關 B3）。

### C6. Blob 主機硬編碼
- 路徑：`src/lib/blob-host.ts`、`next.config.ts`
- 建議：與 `BLOB_STORE_ID`／環境變數對齊，換 store 不必改碼。

### C7. 開發用 image／origin 設定
- 路徑：`next.config.ts`（`dangerouslyAllowLocalIP`、Tailscale／區網 `allowedDevOrigins`）
- 建議：確認 production build 不會帶進不必要放寬。

### C8. Firebase config 寫死在 repo
- 路徑：`src/lib/firebase.ts`、`src/lib/firebase-id-token.ts`
- 建議：多環境時改 `NEXT_PUBLIC_FIREBASE_*`。

---

## D. 已知可接受／後續再議

- 訪客下單確認信 API 仍可呼叫（有 IP rate limit）；進一步可加 CSRF／簽章。
- `settings/order_seq` 任何人可遞增（只影響編號，不洩個資）。
- 優惠券匿名可扣 `usesLeft`（避免訪客結帳失敗；惡意可耗券次數）。
- 帳戶註銷後訂單改寫仍受 admin-only 限制（見 C3）。

---

## E. 建議修復順序

1. 複測 A 區勾選  
2. B2（拿掉正式環境 skip／假卡）  
3. B1（伺服器驗價／庫存）  
4. B3 + C5（登入與 users get）  
5. B4、B5、C1–C4、C6–C8
