# 稍後檢查：Firestore rules／郵件 API

部署狀態：`tester-ec75c` firestore rules 已於 2026-12-05 deploy。

## 必測

- [ ] 未登入／非管理員無法列出全部訂單
- [ ] 前台下單成功，訂單編號為 `YYYYMM###`（來自 `settings/order_seq`）
- [ ] 註冊寄驗證碼：需已登入；未帶 token 應 401
- [ ] 驗證頁：須用註冊信箱登入後再輸入 6 碼
- [ ] 後台出貨通知：需管理員登入；未登入應 401
- [ ] 會員無法自行把 `storeCredit` 調高
- [ ] 非管理員無法任意改 coupon（只能扣 `usesLeft`）

## 相關路徑

- `firestore.rules`
- `src/app/page.tsx`（下單編號、send-code token）
- `src/app/verify/page.tsx`
- `src/app/api/send-code/route.ts`
- `src/app/api/send-order/route.ts`
- `src/app/api/send-welcome/route.ts`
- `.env.local`：`ADMIN_EMAILS` / `NEXT_PUBLIC_ADMIN_EMAILS`
- Firestore：`settings/admins.emails`
