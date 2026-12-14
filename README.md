# BEAUTY AI — React + Gemini + Supabase

跨境美妝購物輔助 Web App 專案骨架。包含 12 筆示範商品、React 前端、Supabase schema/seed，以及 Gemini Edge Function。API key 尚未設定時，前端可在展示模式使用內建模擬資料。

## 需求
- Node.js 20+
- Supabase project
- Google AI Studio Gemini API key（之後設定）
- Make 帳號（自動化情境為選用）

## iPad 部署與持續修改
請先閱讀 [`IPAD_DEPLOY_GUIDE.md`](./IPAD_DEPLOY_GUIDE.md)，依照 GitHub → Vercel → Supabase 的步驟設定。專案已附上 `vercel.json`，可支援 Vite 單頁應用程式路由。

## 本機啟動
```bash
npm install
cp .env.example .env.local
npm run dev
```
若尚未填入 Supabase 環境變數，網站仍可顯示內建 12 筆示範商品；Supabase/Gemini 操作按鈕會保持停用。

## Supabase 設定
1. 建立 Supabase project。
2. 在 SQL Editor 依序執行 `supabase/schema.sql`、`supabase/seed.sql`。
3. 將 Project URL 與 anon/publishable key 填入 `.env.local`：
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```
4. 前端目前只讀取公開商品目錄。商品新增/修改應透過受信任 Edge Function 或管理端執行；不要為了方便開放匿名商品寫入。

## 部署 Gemini Edge Function
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY GEMINI_MODEL=gemini-2.0-flash
supabase functions deploy beauty-ai
```
設定完成後，重新啟動 Vite。前端呼叫 Supabase Edge Function `beauty-ai`，API key 留在伺服器端，不進入瀏覽器 bundle。

> 模型名稱可能隨 Google 可用模型調整；若指定模型不可用，請在 Supabase secrets 更新 GEMINI_MODEL。

## Make
請依 `docs/MAKE_AUTOMATION.md` 建立 Scenario A/B/C。Make 用於後台匯入與排程，不是即時互動的必要依賴。

## 目前已完成
- React 響應式介面與簡約奶油綠風格
- 商品探索、搜尋、分類、商品詳情
- 比較清單（最多 3 項）、單位價格
- 收藏（目前前端記憶體狀態；尚未持久化至使用者帳號）
- 需求／預算篩選式推薦
- Supabase products / favorites / comparison / AI analysis schema
- 12 筆模擬商品 seed
- Gemini Edge Function：商品分析、商品文字結構化、推薦
- Make 自動化流程規格

## 尚未完成／正式上線前必做
- 真實登入與使用者收藏持久化
- Edge Function 的使用者驗證、rate limit、quota 控制
- 管理員專用商品寫入 API（目前前端匯入按鈕會呼叫 AI，但要正式開放新增，需建立受保護的 upsert function；不要開放 public insert policy）
- 商品來源資料授權、來源 URL 與實際商品資料核對
- 即時匯率服務與價格更新來源
- 自動化測試、錯誤監控、隱私權政策及部署設定

## 資料聲明
種子商品的台幣價格、原始標價及部分成分欄位是專題展示用模擬資料，並非即時零售報價或完整 INCI 成分表。上線前應逐項核對品牌官方資料、商品版本、完整成分及售價。
